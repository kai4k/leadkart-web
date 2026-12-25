/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeaveRequestDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeaveRequestDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		membership_id: /*#__PURE__*/ z.string().uuid(),
		member_name: /*#__PURE__*/ z.string(),
		leave_type_id: /*#__PURE__*/ z.string().uuid(),
		from_date: /*#__PURE__*/ z.string(),
		to_date: /*#__PURE__*/ z.string(),
		from_half: /*#__PURE__*/ z.enum(['full', 'first_half', 'second_half']),
		to_half: /*#__PURE__*/ z.enum(['full', 'first_half', 'second_half']),
		half_days: /*#__PURE__*/ z.number().int(),
		reason: /*#__PURE__*/ z.string().optional(),
		state: /*#__PURE__*/ z.enum(['pending', 'approved', 'rejected', 'cancelled']),
		applied_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		manager_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		decided_by: /*#__PURE__*/ z.string().uuid().optional(),
		decided_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		decision_reason: /*#__PURE__*/ z.string().optional(),
		cancelled_by: /*#__PURE__*/ z.string().uuid().optional(),
		cancelled_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		cancel_reason: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
