/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MarketplaceLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MarketplaceLeadDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		contact_name: z.string(),
		city: z.string(),
		district: z.string(),
		state: z.string(),
		pincode: z.string(),
		has_drug_licence: z.boolean(),
		has_gst: z.boolean(),
		gst_verified: z.boolean(),
		has_pan: z.boolean(),
		business_type: z.string(),
		medicine_system: z.string(),
		product_ranges: z.array(z.string()).optional(),
		dosage_forms: z.array(z.string()).optional(),
		order_value: z.string(),
		buy_timeline: z.string(),
		verified_at: z.string().datetime({ offset: true })
	})
	.passthrough();
