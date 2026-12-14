/**
 * Gateway for Orders' discount and write-off approval requests (`/v1/orders/approvals`). Components never call it:
 * they go through `queries.ts`. A request the caller may not see is 404 `approval_not_found` (out of scope = not
 * found). A decision answers the request as `GET` returns it (200), or `204` once it committed (ADR 0074).
 */
import { api, type LoadTransport } from '#lib/api/client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	approvalSchema,
	listApprovalsSchema,
	type Approval,
	type ApprovalBox,
	type ApprovalKind
} from './schemas';

/** One keyset page of a box, newest first. `to_decide` needs the kind (each has its own permission and limit). */
export async function listApprovals(
	params: { box: ApprovalBox; kind: ApprovalKind } & CursorParams,
	signal?: AbortSignal,
	via?: LoadTransport
): Promise<Page<Approval>> {
	const { cursor, page_size, box, kind } = params;
	return toPage(
		await api.get('/v1/orders/approvals', listApprovalsSchema, {
			query: { box, kind, ...cursorQuery({ cursor, page_size }) },
			signal,
			via
		}),
		'items'
	);
}

export const getApproval = (id: string, signal?: AbortSignal): Promise<Approval> =>
	api.get(`/v1/orders/approvals/${seg(id)}`, approvalSchema, { signal });

/** Approve: a write-off posts in the same transaction (422 `exceeds_outstanding` when a payment came in meanwhile). */
export const approveApproval = (id: string): Promise<Approval | null> =>
	api.postResource(`/v1/orders/approvals/${seg(id)}/approve`, {}, approvalSchema);

/** Reject, with the reason the requester reads. */
export const rejectApproval = (id: string, reason: string): Promise<Approval | null> =>
	api.postResource(`/v1/orders/approvals/${seg(id)}/reject`, { reason }, approvalSchema);

/** The requester takes their pending request back (`POST …/cancel`; the request reads `withdrawn`). */
export const withdrawApproval = (id: string): Promise<Approval | null> =>
	api.postResource(`/v1/orders/approvals/${seg(id)}/cancel`, {}, approvalSchema);
