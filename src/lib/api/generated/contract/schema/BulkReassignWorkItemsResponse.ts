/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkReassignWorkItemsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkReassignWorkItemsResponse = /*#__PURE__*/ z
	.object({
		batch_id: z.string().uuid(),
		assigned: z.number().int(),
		skipped: z.array(
			z
				.object({
					work_item_id: z.string().uuid(),
					code: z.enum(['work_item_not_found', 'work_item_terminal', 'work_item_moved'])
				})
				.passthrough()
		),
		remaining: z.number().int()
	})
	.passthrough();
