/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MarketplaceLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MarketplaceLeadDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		contact_name: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string(),
		district: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.string(),
		pincode: /*#__PURE__*/ z.string(),
		has_drug_licence: /*#__PURE__*/ z.boolean(),
		has_gst: /*#__PURE__*/ z.boolean(),
		gst_verified: /*#__PURE__*/ z.boolean(),
		has_pan: /*#__PURE__*/ z.boolean(),
		business_type: /*#__PURE__*/ z.string(),
		medicine_system: /*#__PURE__*/ z.string(),
		product_ranges: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		dosage_forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		order_value: /*#__PURE__*/ z.string(),
		buy_timeline: /*#__PURE__*/ z.string(),
		verified_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
