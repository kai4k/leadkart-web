/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `permission-requests` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const CreatePermissionRequestRequest = /*#__PURE__*/ z
	.object({
		permission: z.string(),
		duration_days: z.number().int().gte(1).lte(90).optional(),
		reason: z.string().min(10).max(1024)
	})
	.passthrough();
export const CreatePermissionRequestResponse = /*#__PURE__*/ z
	.object({
		request_id: z.string().uuid(),
		approver_membership_id: z.string().uuid().optional(),
		status: z.literal('pending')
	})
	.passthrough();
export const PermissionRequestDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		requester_membership_id: z.string().uuid(),
		permission: z.string(),
		duration_days: z.number().int(),
		reason: z.string(),
		state: z.enum(['pending', 'approved', 'denied', 'cancelled']),
		approver_membership_id: z.string().uuid().optional(),
		decided_at: z.string().datetime({ offset: true }).optional(),
		decision_reason: z.string().optional(),
		cancel_cause: z.literal('requester_left').optional(),
		expires_at: z.string().datetime({ offset: true }).optional(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true }),
		can_approve: z.boolean().optional()
	})
	.passthrough();
export const ListPermissionRequestsResponse = /*#__PURE__*/ z
	.object({
		requests: z.array(PermissionRequestDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const ApprovePermissionRequestRequest = /*#__PURE__*/ z
	.object({ decision_reason: z.string().max(1024) })
	.partial()
	.passthrough();
export const DenyPermissionRequestRequest = /*#__PURE__*/ z
	.object({ decision_reason: z.string().min(1).max(1024) })
	.passthrough();

export { ErrorResponse };
