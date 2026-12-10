/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `EmailChangeRequestDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const EmailChangeRequestDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		tenant_id: /*#__PURE__*/ z.string().uuid(),
		requester_membership_id: /*#__PURE__*/ z.string().uuid(),
		person_id: /*#__PURE__*/ z.string().uuid(),
		current_email: /*#__PURE__*/ z.string().email(),
		new_email: /*#__PURE__*/ z.string().email(),
		reason: /*#__PURE__*/ z.string(),
		approver: /*#__PURE__*/ z.enum(['company', 'platform']),
		state: /*#__PURE__*/ z.enum(['pending', 'approved', 'denied', 'cancelled']),
		decided_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		decided_by_staff: /*#__PURE__*/ z.boolean(),
		decided_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		decision_reason: /*#__PURE__*/ z.string().optional(),
		cancel_cause: /*#__PURE__*/ z
			.enum(['withdrawn', 'superseded', 'requester_left', 'email_changed'])
			.optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
