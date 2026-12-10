/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OrderLineItemDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const OrderLineItemDto = /*#__PURE__*/ z
	.object({
		product_id: /*#__PURE__*/ z.string().uuid(),
		sku: /*#__PURE__*/ z.string(),
		description: /*#__PURE__*/ z.string().optional(),
		quantity: /*#__PURE__*/ z.number().int().gte(1),
		unit_mrp_paise: /*#__PURE__*/ z.number().int().gte(0).optional(),
		list_rate_paise: /*#__PURE__*/ z.number().int().gte(0).optional(),
		discount_bps: /*#__PURE__*/ z.number().int().gte(0).lte(9999),
		unit_sale_paise: /*#__PURE__*/ z.number().int().gte(1),
		gst_rate_bps: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.literal(0),
			/*#__PURE__*/ z.literal(500),
			/*#__PURE__*/ z.literal(1800),
			/*#__PURE__*/ z.literal(4000)
		]),
		hsn: /*#__PURE__*/ z.string().optional(),
		rate_overridden: /*#__PURE__*/ z.boolean().optional()
	})
	.passthrough();
