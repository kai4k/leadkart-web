/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MarketplaceLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { QuoteDto } from './QuoteDto';

export const MarketplaceLeadDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		masked_name: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string(),
		district: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.string(),
		pincode_masked: /*#__PURE__*/ z.string(),
		business_type: /*#__PURE__*/ z.string(),
		medicine_system: /*#__PURE__*/ z.string(),
		product_ranges: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		dosage_forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		order_value: /*#__PURE__*/ z.string(),
		buy_timeline: /*#__PURE__*/ z.string(),
		has_drug_licence: /*#__PURE__*/ z.boolean(),
		has_gst: /*#__PURE__*/ z.boolean(),
		gst_verified: /*#__PURE__*/ z.boolean(),
		tier: /*#__PURE__*/ z.string(),
		quote: QuoteDto,
		buyers: /*#__PURE__*/ z.number().int(),
		sale_limit: /*#__PURE__*/ z.number().int(),
		slots_left: /*#__PURE__*/ z.number().int(),
		exclusive: /*#__PURE__*/ z.boolean(),
		last_verified_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		verified_via: /*#__PURE__*/ z.string(),
		quality_score: /*#__PURE__*/ z.number().int().gte(0).lte(100)
	})
	.passthrough();
