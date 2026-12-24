/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `StockCountLineDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const StockCountLineDto = /*#__PURE__*/ z
	.object({
		batch: /*#__PURE__*/ z
			.object({
				id: /*#__PURE__*/ z.string().uuid(),
				number: /*#__PURE__*/ z.string(),
				expiry_date: /*#__PURE__*/ z.string().optional()
			})
			.passthrough(),
		product: /*#__PURE__*/ z
			.object({
				id: /*#__PURE__*/ z.string().uuid(),
				name: /*#__PURE__*/ z.string(),
				sku: /*#__PURE__*/ z.string()
			})
			.passthrough(),
		on_hand: /*#__PURE__*/ z.number().int(),
		system_qty: /*#__PURE__*/ z.number().int().optional(),
		counted: /*#__PURE__*/ z.number().int().optional(),
		difference: /*#__PURE__*/ z.number().int().optional(),
		moved: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
