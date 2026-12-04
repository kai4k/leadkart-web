/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WorkItemAssignmentDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const WorkItemAssignmentDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		work_item_id: z.string().uuid(),
		previous_assignee_membership_id: z.string().uuid().optional(),
		assignee_membership_id: z.string().uuid(),
		assigned_by_membership_id: z.string().uuid().optional(),
		by_support: z.boolean().optional(),
		reason: z.string().optional(),
		batch_id: z.string().uuid().optional(),
		assigned_at: z.string().datetime({ offset: true })
	})
	.passthrough();
