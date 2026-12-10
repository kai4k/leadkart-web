/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PermissionRequestDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PermissionRequestDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		requester_membership_id: /*#__PURE__*/ z.string().uuid(),
		permission: /*#__PURE__*/ z.string(),
		duration_days: /*#__PURE__*/ z.number().int(),
		reason: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.enum(['pending', 'approved', 'denied', 'cancelled']),
		approver_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		decided_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		decision_reason: /*#__PURE__*/ z.string().optional(),
		cancel_cause: /*#__PURE__*/ z.literal('requester_left').optional(),
		expires_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		can_approve: /*#__PURE__*/ z.boolean().optional()
	})
	.passthrough();
