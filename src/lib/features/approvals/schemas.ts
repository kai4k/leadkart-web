/**
 * Orders' discount and write-off approval requests as Go sends them (`/v1/orders/approvals`): the generated contract.
 * A request is a quotation revision's discount above the requester's limit, or a write-off of an order's unpaid
 * balance above it. `value` and `limit` are basis points for a discount and paise for a write-off.
 */
import type { z } from 'zod';
import {
	ApprovalDto,
	BulkApproveResponse,
	ListApprovalsResponse
} from '#lib/api/generated/contract/orders.ts';

export const approvalSchema = ApprovalDto;
export type Approval = z.output<typeof approvalSchema>;
export type ApprovalState = Approval['state'];
export type ApprovalKind = Approval['kind'];
export const listApprovalsSchema = ListApprovalsResponse;
export const bulkApproveSchema = BulkApproveResponse;
export type BulkApproveResult = z.output<typeof bulkApproveSchema>;

/** The two kinds of the Approvals app this feature serves, by the name in the path. */
export const ORDER_APPROVAL_KINDS = {
	discounts: 'discount',
	'write-offs': 'write_off'
} as const satisfies Record<string, ApprovalKind>;
export type OrderApprovalKindPath = keyof typeof ORDER_APPROVAL_KINDS;

/** Go's two boxes: what waits on the caller, and the caller's own requests. */
export type ApprovalBox = 'to_decide' | 'mine';
