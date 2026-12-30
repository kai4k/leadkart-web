/**
 * Gateway for Orders' discount and write-off approval requests (`/v1/orders/approvals`). Components never call it:
 * they go through `queries.ts`. A request the caller may not see is 404 `approval_not_found` (out of scope = not
 * found). A decision answers the request as `GET` returns it (200), or `204` once it committed (ADR 0074).
 */
import { commandHeader } from '#lib/api/command-header.ts';
import { api, type LoadTransport } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import type { RequestListParams } from '#lib/components/data/request-list-config.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	approvalSchema,
	listApprovalsSchema,
	bulkApproveSchema,
	type Approval,
	type BulkApproveResult,
	type ApprovalBox,
	type ApprovalKind
} from './schemas';

/** One keyset page of a box, oldest first unless asked. `to_decide` needs the kind (each has its own limit). */
export async function listApprovals(
	params: { box: ApprovalBox; kind: ApprovalKind } & RequestListParams & CursorParams,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<Approval> & { meta: { sort?: string } }> {
	const { cursor, page_size, ...query } = params;
	const res = await api.get('/v1/orders/approvals', listApprovalsSchema, {
		query: { ...query, ...cursorQuery({ cursor, page_size }) },
		signal,
		via
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

/** Approve up to 50 at once, each under the single route's rules; a refused one is answered with its code. */
export const bulkApprove = (
	approvalIds: string[],
	note: string,
	commandId: string
): Promise<BulkApproveResult> =>
	api.postJson(
		'/v1/orders/approvals/bulk-approve',
		{ approval_ids: approvalIds, ...(note ? { note } : {}) },
		bulkApproveSchema,
		{ headers: { 'X-Command-Id': commandId }, resendSafe: true }
	);

export const getApproval = (id: string, signal?: AbortSignal): Promise<Approval> =>
	api.get(`/v1/orders/approvals/${seg(id)}`, approvalSchema, { signal });

/** Approve: a write-off posts in the same transaction (422 `exceeds_outstanding` when a payment came in meanwhile). */
export const approveApproval = (id: string, commandId: string): Promise<Approval | null> =>
	api.postResource(`/v1/orders/approvals/${seg(id)}/approve`, {}, approvalSchema, {
		headers: commandHeader(commandId)
	});

/** Reject, with the reason the requester reads. */
export const rejectApproval = (id: string, reason: string): Promise<Approval | null> =>
	api.postResource(`/v1/orders/approvals/${seg(id)}/reject`, { reason }, approvalSchema);

/** The requester takes their pending request back (`POST …/cancel`; the request reads `withdrawn`). */
export const withdrawApproval = (id: string): Promise<Approval | null> =>
	api.postResource(`/v1/orders/approvals/${seg(id)}/cancel`, {}, approvalSchema);
