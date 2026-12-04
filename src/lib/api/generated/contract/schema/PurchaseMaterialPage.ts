/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMaterialPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseMaterialPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					name: z.string(),
					unit: z.string(),
					hsn: z.string().optional(),
					gst_rate_bps: z.number().int(),
					reorder_level: z.number().int(),
					quantity_on_hand: z.number().int(),
					is_active: z.boolean(),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
