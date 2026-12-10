/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkReassignWorkItemsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkReassignWorkItemsResponse = /*#__PURE__*/ z
	.object({
		batch_id: /*#__PURE__*/ z.string().uuid(),
		assigned: /*#__PURE__*/ z.number().int(),
		skipped: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					work_item_id: /*#__PURE__*/ z.string().uuid(),
					code: /*#__PURE__*/ z.enum([
						'work_item_not_found',
						'work_item_terminal',
						'work_item_moved'
					])
				})
				.passthrough()
		),
		remaining: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
