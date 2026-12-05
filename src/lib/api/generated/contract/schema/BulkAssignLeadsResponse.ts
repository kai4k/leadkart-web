/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkAssignLeadsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkAssignLeadsResponse = /*#__PURE__*/ z
	.object({
		batch_id: z.string().uuid(),
		assigned: z.number().int(),
		skipped: z.array(
			z
				.object({ lead_id: z.string().uuid(), code: z.enum(['lead_not_found', 'lead_moved']) })
				.passthrough()
		),
		remaining: z.number().int()
	})
	.passthrough();
