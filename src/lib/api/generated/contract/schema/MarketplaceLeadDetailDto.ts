/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MarketplaceLeadDetailDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MarketplaceLeadDto } from './MarketplaceLeadDto';
import { PurchaseDto } from './PurchaseDto';

export const MarketplaceLeadDetailDto = /*#__PURE__*/ MarketplaceLeadDto.and(
	/*#__PURE__*/ z
		.object({
			public_note: /*#__PURE__*/ z.string(),
			consent_recorded: /*#__PURE__*/ z.boolean(),
			verification_calls: /*#__PURE__*/ z.array(
				/*#__PURE__*/ z
					.object({
						at: /*#__PURE__*/ z.string().datetime({ offset: true }),
						outcome: /*#__PURE__*/ z.string()
					})
					.passthrough()
			),
			quote_breakdown: /*#__PURE__*/ z
				.object({
					base_paisa: /*#__PURE__*/ z.number().int(),
					volume_discount_bps: /*#__PURE__*/ z.number().int(),
					list_price_paisa: /*#__PURE__*/ z.number().int(),
					pricing_mode: /*#__PURE__*/ z.string(),
					amount_paisa: /*#__PURE__*/ z.number().int()
				})
				.passthrough(),
			owned: /*#__PURE__*/ z.boolean(),
			purchase: /*#__PURE__*/ PurchaseDto.nullable()
		})
		.passthrough()
);
