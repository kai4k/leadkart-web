/**
 * TanStack Query hooks for the operator people surface.
 */
import { createQuery } from '@tanstack/svelte-query';
import * as api from './api';
import type { LoadTransport } from '#lib/api/bff-client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import type { RecoveryTarget } from '#lib/features/account-recovery/types.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import type {
	EmailChangeApprover,
	EmailChangeRequest
} from '#lib/features/email-change-requests/schemas.ts';
import { searchReady } from '#lib/utils/search-text.ts';
import type { PersonDto } from './types';
import type { SearchPersonHit } from '#lib/features/search/schemas.ts';

// ── Query key factory ──────────────────────────────────────────────

const peopleKeys = {
	all: ['persons'] as const,
	searches: () => [...peopleKeys.all, 'search'] as const,
	search: (q: string) => [...peopleKeys.all, 'search', q] as const,
	detail: (id: string) => [...peopleKeys.all, 'detail', id] as const,
	memberships: (id: string) => [...peopleKeys.all, 'memberships', id] as const,
	// LeadKart staff's queue of email-change requests: under the requests' own root, so a member's decision reaches it
	emailChanges: (approver?: EmailChangeApprover) =>
		[...queryRoots.emailChangeRequests, 'staff', ...(approver ? [approver] : [])] as const
};

// ── Query hooks ────────────────────────────────────────────────────

/**
 * The people a search found, read as the list pane reads a list. Go searches, it does not list: ONE page that says
 * it is the last (20 hits at most), switched off until there are two characters to ask with. `partial` carries
 * Go's "gave up at its time limit" so a list that came back short is never read as "nobody matches".
 */
export function personsList(
	getQuery: () => string
): InfiniteList<SearchPersonHit, { cut: boolean }> {
	return createInfiniteList<SearchPersonHit, { cut: boolean }>({
		read: () => ({
			queryKey: peopleKeys.search(getQuery()),
			queryFn: async ({ signal }) => {
				const found = await api.searchPersons(getQuery(), signal);
				// one page: what Go left out is not a next page, so it travels beside the items
				return {
					items: found.persons,
					has_more: false,
					partial: found.has_partial,
					meta: { cut: found.has_more }
				};
			}
		}),
		// the one search rule (2 to 100 characters, as Go counts them)
		enabled: () => searchReady(getQuery())
	});
}

/** Single person by ID, created once: the id is read each time the query runs (platform.users.view). */
export function personDetailQuery(personId: () => string) {
	return createQuery(() => ({
		queryKey: peopleKeys.detail(personId()),
		queryFn: ({ signal }) => api.getPerson(personId(), signal),
		enabled: Boolean(personId())
	}));
}

/** Cross-tenant memberships for a person, created once — operator-scoped. */
export function personMembershipsQuery(personId: () => string) {
	return createQuery(() => ({
		queryKey: peopleKeys.memberships(personId()),
		queryFn: ({ signal }) => api.listPersonMemberships(personId(), signal),
		enabled: Boolean(personId())
	}));
}

// ── Mutation hooks ─────────────────────────────────────────────────

/** Globally suspend a person across all tenants. inlineErrors: the dialog shows the failure. */
export function globalSuspendMutation() {
	return createResourceMutation({
		fn: ({ id, reason }: { id: string; reason: string }) => api.globalSuspend(id, { reason }),
		// the answer is the person as GET returns it (ADR 0074); a 204 re-reads it
		writes: ({ id }, person) => [[peopleKeys.detail(id), person]],
		invalidate: () => [],
		successToast: 'Person globally suspended',
		inlineErrors: true
	});
}

/** Lift an existing global suspension. */
export function liftGlobalSuspensionMutation() {
	return createResourceMutation({
		fn: (id: string) => api.liftGlobalSuspension(id),
		writes: (id, person) => [[peopleKeys.detail(id), person]],
		invalidate: () => [],
		successToast: 'Suspension lifted'
	});
}

export function resetPersonMfaMutation() {
	return createResourceMutation({
		fn: ({ id, reason }: { id: string; reason: string }) => api.resetPersonMfa(id, reason),
		writes: ({ id }, person) => [[peopleKeys.detail(id), person]],
		invalidate: () => [],
		successToast: 'Two-step sign-in reset',
		ownStepUp: true
	});
}

// ── LeadKart staff's credential actions on a person (ADR 0078) ──

/**
 * LeadKart staff's account recovery on a person: the gateway's two calls and the keys a change refreshes (the search
 * hits show the address). The shared actions make the mutations from it.
 */
export const personRecovery: RecoveryTarget<PersonDto> = {
	reach: 'person',
	change: (id, email) => api.changePersonEmail(id, email),
	reset: (id, membershipIds) => api.resetPersonPassword(id, membershipIds),
	detail: peopleKeys.detail,
	lists: () => [peopleKeys.searches()]
};

// ── LeadKart staff's queue of email-change requests (ADR 0078) ──

/**
 * Every company's pending requests, oldest first (staff may decide any); `getApprover` narrows them to the ones only
 * staff may decide (`platform`) or the rest (`company`), none for all.
 */
export function staffEmailChangeList(
	enabled: () => boolean = () => true,
	getApprover: () => EmailChangeApprover | undefined = () => undefined
): InfiniteList<EmailChangeRequest> {
	return createInfiniteList<EmailChangeRequest>({
		read: () => staffEmailChangesRead(getApprover()),
		enabled
	});
}

/** One approver filter's queue read: its key and its page read (the list, and the first screen a load reads). */
export const staffEmailChangesRead = (
	approver: EmailChangeApprover | undefined,
	via?: LoadTransport
) => ({
	queryKey: peopleKeys.emailChanges(approver),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listStaffEmailChangeRequests({ cursor, approver }, signal, via)
});

/**
 * One request by id, for a link to one the queue has not loaded (the queue is oldest first, a new request is on its
 * last page). Under the staff root, so a decision re-reads it. 404 and 400 are answers: nothing to retry.
 */
export function staffEmailChangeQuery(getId: () => string, enabled: () => boolean) {
	return createQuery(() => ({
		queryKey: [...peopleKeys.emailChanges(), 'detail', getId()] as const,
		queryFn: ({ signal }) => api.getStaffEmailChangeRequest(getId(), signal),
		enabled: Boolean(getId()) && enabled()
	}));
}

/** A decision answers the decided request; the queue lists pending ones only, so it re-reads, and so do the members. */
function staffDecision<V extends { id: string }>(
	fn: (v: V) => Promise<EmailChangeRequest | null>,
	successToast: string
) {
	return createResourceMutation({
		fn,
		invalidate: () => [peopleKeys.emailChanges(), queryRoots.users, peopleKeys.all],
		invalidateOnError: () => [peopleKeys.emailChanges()],
		successToast,
		inlineErrors: true
	});
}

export const approveStaffEmailChangeMutation = () =>
	staffDecision((v: { id: string }) => api.approveStaffEmailChange(v.id), 'Email change approved');

export const denyStaffEmailChangeMutation = () =>
	staffDecision(
		(v: { id: string; reason: string }) => api.denyStaffEmailChange(v.id, v.reason),
		'Email change denied'
	);
