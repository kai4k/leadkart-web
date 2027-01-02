/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetPriceListItemsRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const SetPriceListItemsRequest = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					product_id: /*#__PURE__*/ z.string().uuid().optional(),
					sku: /*#__PURE__*/ z.string().optional(),
					rate_paise: /*#__PURE__*/ z.number().int().gte(0)
				})
				.passthrough()
		),
		expected_version: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
