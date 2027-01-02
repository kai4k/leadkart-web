/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PriceListDetailDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { PriceListDto } from './PriceListDto';

export const PriceListDetailDto = /*#__PURE__*/ PriceListDto.and(
	/*#__PURE__*/ z
		.object({
			items: /*#__PURE__*/ z.array(
				/*#__PURE__*/ z
					.object({
						product_id: /*#__PURE__*/ z.string().uuid(),
						sku: /*#__PURE__*/ z.string(),
						product_name: /*#__PURE__*/ z.string(),
						rate_paise: /*#__PURE__*/ z.number().int()
					})
					.passthrough()
			)
		})
		.passthrough()
);
