/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderLineItemDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const OrderLineItemDto = /*#__PURE__*/ z
	.object({
		product_id: z.string().uuid(),
		sku: z.string(),
		description: z.string().optional(),
		quantity: z.number().int().gte(1),
		unit_mrp_paise: z.number().int().gte(0).optional(),
		list_rate_paise: z.number().int().gte(0).optional(),
		discount_bps: z.number().int().gte(0).lte(9999),
		unit_sale_paise: z.number().int().gte(1),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		hsn: z.string().optional(),
		rate_overridden: z.boolean().optional()
	})
	.passthrough();
