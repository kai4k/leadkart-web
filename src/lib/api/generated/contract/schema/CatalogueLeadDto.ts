/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CatalogueLeadDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CatalogueLeadDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		source_contact_id: /*#__PURE__*/ z.string().uuid(),
		contact_name: /*#__PURE__*/ z.string(),
		mobile_e164: /*#__PURE__*/ z.string(),
		email: /*#__PURE__*/ z.string(),
		pincode: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string(),
		district: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.string(),
		business_type: /*#__PURE__*/ z.string(),
		medicine_system: /*#__PURE__*/ z.string(),
		product_ranges: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()),
		order_value: /*#__PURE__*/ z.string(),
		buy_timeline: /*#__PURE__*/ z.string(),
		has_drug_licence: /*#__PURE__*/ z.boolean(),
		has_gst: /*#__PURE__*/ z.boolean(),
		gst_verified: /*#__PURE__*/ z.boolean(),
		tier: /*#__PURE__*/ z.enum(['standard', 'priority', 'premium']),
		sale_limit: /*#__PURE__*/ z.number().int(),
		purchase_count: /*#__PURE__*/ z.number().int(),
		slots_left: /*#__PURE__*/ z.number().int(),
		base_price_paisa: /*#__PURE__*/ z.number().int(),
		price_override_paisa: /*#__PURE__*/ z.number().int().nullable(),
		current_price_paisa: /*#__PURE__*/ z.number().int(),
		listing_state: /*#__PURE__*/ z.enum(['listed', 'unlisted']),
		unlisted_reason: /*#__PURE__*/ z.string().nullable(),
		last_verified_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		verified_via: /*#__PURE__*/ z.enum(['call', 'batch']),
		consent_recorded: /*#__PURE__*/ z.boolean(),
		public_note: /*#__PURE__*/ z.string(),
		do_not_contact: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
