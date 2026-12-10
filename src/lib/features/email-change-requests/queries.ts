/**
 * TanStack Query hooks for email-change requests (ADR 0078).
 *
 * Two scopes of the same request: the caller's own (`role=requester`) and the company's queue they may decide
 * (`role=approver`); LeadKart staff's queue is the People app's (`features/operator/people`). A decision answers the request
 * (200) or nothing (204): `createResourceMutation` writes it into its entry (re-read on a 204) and every list re-reads;
 * an approval changes the member's email, so the members' lists re-read too.
 */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import type { EmailChangeRequest, EmailChangeRole, RequestEmailChange } from './schemas';

const emailChangeKeys = {
	all: queryRoots.emailChangeRequests,
	lists: () => [...emailChangeKeys.all, 'list'] as const,
	list: (role: EmailChangeRole) => [...emailChangeKeys.lists(), role] as const,
	detail: (id: string) => [...emailChangeKeys.all, 'detail', id] as const,
	mine: () => [...emailChangeKeys.all, 'mine'] as const
};

/** Every page of one scope, loaded as the list scrolls; `getRole` is read reactively. */
/** One box's list read: its key and its page read (the list, and the first screen a load reads). */
export const emailChangesRead = (role: EmailChangeRole, via?: LoadTransport) => ({
	queryKey: emailChangeKeys.list(role),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listEmailChangeRequests({ role, cursor }, signal, via)
});

export function emailChangeList(
	getRole: () => EmailChangeRole,
	/** holds the list back while another section of the Approvals app is the open one */
	enabled: () => boolean = () => true
): InfiniteList<EmailChangeRequest> {
	return createInfiniteList<EmailChangeRequest>({
		queryKey: () => emailChangesRead(getRole()).queryKey,
		queryFn: (ctx) => emailChangesRead(getRole()).queryFn(ctx),
		enabled
	});
}

export function emailChangeDetailQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: emailChangeKeys.detail(getId()),
		queryFn: ({ signal }) => api.getEmailChangeRequest(getId(), signal),
		enabled: Boolean(getId())
	}));
}

/**
 * The caller's request that is waiting, if any (Go keeps one pending request per person): the newest page of their
 * own requests, read once for the Security page. The request itself opens in the Approvals app's "My requests".
 */
export function myPendingEmailChangeQuery() {
	return createQuery(() => ({
		queryKey: emailChangeKeys.mine(),
		queryFn: async ({ signal }) => {
			const page = await api.listEmailChangeRequests({ role: 'requester', page_size: 20 }, signal);
			return page.items.find((r) => r.state === 'pending') ?? null;
		}
	}));
}

export function requestEmailChangeMutation() {
	return createResourceMutation({
		fn: (req: RequestEmailChange) => api.requestEmailChange(req),
		invalidate: () => [emailChangeKeys.all],
		successToast: 'Request sent',
		inlineErrors: true
	});
}

/** What a decision of a company request changes: its own entry (the answer), every list, and the members' emails. */
function companyDecision<V extends { id: string }>(
	fn: (v: V) => Promise<EmailChangeRequest | null>,
	successToast: string
) {
	return createResourceMutation({
		fn,
		writes: (v: V, request) => [[emailChangeKeys.detail(v.id), request]],
		invalidate: () => [
			emailChangeKeys.lists(),
			emailChangeKeys.mine(),
			queryRoots.users,
			queryRoots.home
		],
		// a refusal is an answer about the request (decided by someone else, withdrawn, the address taken meanwhile)
		invalidateOnError: (v: V) => [emailChangeKeys.detail(v.id), emailChangeKeys.lists()],
		successToast,
		// the detail pane says why inline
		inlineErrors: true
	});
}

export const approveEmailChangeMutation = () =>
	companyDecision((v: { id: string }) => api.approveEmailChange(v.id), 'Email change approved');

export const denyEmailChangeMutation = () =>
	companyDecision(
		(v: { id: string; reason: string }) => api.denyEmailChange(v.id, v.reason),
		'Email change denied'
	);

export const withdrawEmailChangeMutation = () =>
	companyDecision((v: { id: string }) => api.withdrawEmailChange(v.id), 'Request withdrawn');
