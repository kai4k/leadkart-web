/**
 * TanStack Query hooks for Orders' discount and write-off approval requests. A decision answers the request (200) or
 * nothing (204): `createResourceMutation` writes it into its entry (re-read on a 204) and every box re-reads, and so
 * do the quotations and orders it changes (an approved discount unblocks the conversion; an approved write-off
 * posts a payment, so what is owed re-reads) and the Home's approvals card.
 */
import { createQuery } from '@tanstack/svelte-query';
import type { LoadTransport } from '#lib/api/client.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { paramsKey, type RequestListParams } from '#lib/components/data/request-list-config.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import { bulkRequestKey, bulkSummary } from '#lib/utils/bulk.ts';
import type { CommandIds } from '#lib/utils/command-ids.ts';
import * as api from './api';
import type { Approval, ApprovalBox, ApprovalKind } from './schemas';

const approvalsKeys = {
	all: queryRoots.approvals,
	lists: () => [...approvalsKeys.all, 'list'] as const,
	list: (box: ApprovalBox, kind: ApprovalKind, params: RequestListParams) =>
		[...approvalsKeys.lists(), box, kind, ...paramsKey(params)] as const,
	detail: (id: string) => [...approvalsKeys.all, 'detail', id] as const
};

/** Every page of one box of one kind, loaded as the list scrolls; both getters are read reactively. */
/** One box and kind's list read: its key and its page read (the list, and the first screen a load reads). */
export const approvalsRead = (
	box: ApprovalBox,
	kind: ApprovalKind,
	via?: LoadTransport,
	params: RequestListParams = {}
) => ({
	queryKey: approvalsKeys.list(box, kind, params),
	queryFn: ({ cursor, signal }: { cursor: string | undefined; signal: AbortSignal }) =>
		api.listApprovals({ ...params, box, kind, cursor }, signal, via)
});

export function approvalsList(
	getBox: () => ApprovalBox,
	getKind: () => ApprovalKind,
	enabled: () => boolean = () => true,
	getParams: () => RequestListParams = () => ({})
): InfiniteList<Approval, { sort?: string }> {
	return createInfiniteList<Approval, { sort?: string }>({
		read: () => approvalsRead(getBox(), getKind(), undefined, getParams()),
		enabled
	});
}

export function approvalQuery(getId: () => string) {
	return createQuery(() => ({
		queryKey: approvalsKeys.detail(getId()),
		queryFn: ({ signal }) => api.getApproval(getId(), signal),
		enabled: Boolean(getId())
	}));
}

/** What a decision moves outside Approvals: an approved write-off also posts a payment. */
const moved = [queryRoots.orders, queryRoots.payments, queryRoots.home];

function decision<V extends { id: string }>(
	fn: (v: V) => Promise<Approval | null>,
	successToast: string
) {
	return createResourceMutation({
		fn,
		writes: (v: V, a) => [[approvalsKeys.detail(v.id), a]],
		invalidate: () => [approvalsKeys.lists(), ...moved],
		// A refusal is an answer about the request (decided by someone else, closed because the balance was
		// settled, a limit that changed): the pane and the boxes re-read it.
		invalidateOnError: (v: V) => [approvalsKeys.detail(v.id), approvalsKeys.lists()],
		successToast,
		// The detail pane says why inline (`decisionError`), so no second toast.
		inlineErrors: true
	});
}

export const approveApprovalMutation = () =>
	decision((v: { id: string }) => api.approveApproval(v.id), 'Approved');

export const rejectApprovalMutation = () =>
	decision((v: { id: string; reason: string }) => api.rejectApproval(v.id, v.reason), 'Rejected');

export const withdrawApprovalMutation = () =>
	decision((v: { id: string }) => api.withdrawApproval(v.id), 'Request withdrawn');

/** Approve the ticked requests under one command id; a failed call keeps the id, so sending again is safe. */
export function bulkApproveMutation() {
	return createResourceMutation({
		fn: (v: { ids: string[]; note: string; commandIds: CommandIds }) =>
			v.commandIds.run(bulkRequestKey(v.ids, { note: v.note }), (commandId) =>
				api.bulkApprove(v.ids, v.note, commandId)
			),
		invalidate: () => [approvalsKeys.all, ...moved],
		// a failed call may have approved part of the batch already
		invalidateOnError: () => [approvalsKeys.all, ...moved],
		successToast: (_v, data) => bulkSummary(data.approved, data.skipped.length, 'approved'),
		successToastVariant: (_v, data) => (data.skipped.length > 0 ? 'warning' : 'success'),
		inlineErrors: true
	});
}
