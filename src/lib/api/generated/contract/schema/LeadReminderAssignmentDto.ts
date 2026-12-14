/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadReminderAssignmentDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadReminderAssignmentDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		reminder_id: /*#__PURE__*/ z.string().uuid(),
		lead_id: /*#__PURE__*/ z.string().uuid(),
		previous_assignee_membership_id: /*#__PURE__*/ z.string().uuid(),
		assignee_membership_id: /*#__PURE__*/ z.string().uuid(),
		assigned_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		by_support: /*#__PURE__*/ z.boolean().optional(),
		reason: /*#__PURE__*/ z.string().optional(),
		batch_id: /*#__PURE__*/ z.string().uuid().optional(),
		assigned_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
