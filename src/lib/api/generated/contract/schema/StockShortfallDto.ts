/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `StockShortfallDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const StockShortfallDto = /*#__PURE__*/ z
	.object({
		product_id: /*#__PURE__*/ z.string().uuid(),
		sku: /*#__PURE__*/ z.string(),
		description: /*#__PURE__*/ z.string(),
		requested_quantity: /*#__PURE__*/ z.number().int().gte(0),
		available_quantity: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
