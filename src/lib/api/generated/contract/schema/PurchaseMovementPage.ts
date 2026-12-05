/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMovementPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseMovementPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					kind: z.enum(['receipt', 'job_work_out', 'job_work_in', 'adjustment']),
					quantity: z.number().int(),
					on_hand_after: z.number().int(),
					reference: z.string(),
					occurred_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
