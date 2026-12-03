/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMaterialOptions` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseMaterialOptions = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					name: z.string(),
					unit: z.string(),
					hsn: z.string().optional(),
					gst_rate_bps: z.number().int(),
					quantity_on_hand: z.number().int(),
					is_active: z.boolean()
				})
				.passthrough()
		)
	})
	.passthrough();
