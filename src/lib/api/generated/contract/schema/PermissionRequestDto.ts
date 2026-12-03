/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PermissionRequestDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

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
