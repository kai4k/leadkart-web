/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListLeadReminderAssignmentsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { LeadReminderAssignmentDto } from './LeadReminderAssignmentDto';

export const ListLeadReminderAssignmentsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(LeadReminderAssignmentDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
