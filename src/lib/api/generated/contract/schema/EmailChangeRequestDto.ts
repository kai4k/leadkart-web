/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `EmailChangeRequestDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const EmailChangeRequestDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		requester_membership_id: z.string().uuid(),
		person_id: z.string().uuid(),
		current_email: z.string().email(),
		new_email: z.string().email(),
		reason: z.string(),
		approver: z.enum(['company', 'platform']),
		state: z.enum(['pending', 'approved', 'denied', 'cancelled']),
		decided_by_membership_id: z.string().uuid().optional(),
		decided_by_staff: z.boolean(),
		decided_at: z.string().datetime({ offset: true }).optional(),
		decision_reason: z.string().optional(),
		cancel_cause: z.enum(['withdrawn', 'superseded', 'requester_left', 'email_changed']).optional(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
