/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadReminderAssignmentDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadReminderAssignmentDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		reminder_id: z.string().uuid(),
		lead_id: z.string().uuid(),
		previous_assignee_membership_id: z.string().uuid(),
		assignee_membership_id: z.string().uuid(),
		assigned_by_membership_id: z.string().uuid().optional(),
		by_support: z.boolean().optional(),
		reason: z.string().optional(),
		batch_id: z.string().uuid().optional(),
		assigned_at: z.string().datetime({ offset: true })
	})
	.passthrough();
