/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListWorkItemAssignmentsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { WorkItemAssignmentDto } from './WorkItemAssignmentDto';

export const ListWorkItemAssignmentsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(WorkItemAssignmentDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
