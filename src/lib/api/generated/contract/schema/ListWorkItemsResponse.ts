/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListWorkItemsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { WorkItemDto } from './WorkItemDto';

export const ListWorkItemsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(WorkItemDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
