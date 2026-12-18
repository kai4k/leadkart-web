/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadImportRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadImportRow = /*#__PURE__*/ z
	.object({
		source_key: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		contact_person: /*#__PURE__*/ z.string(),
		phone: /*#__PURE__*/ z.string(),
		email: /*#__PURE__*/ z.string(),
		address_line1: /*#__PURE__*/ z.string(),
		address_line2: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string(),
		district: /*#__PURE__*/ z.string(),
		pincode: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.string(),
		gstin: /*#__PURE__*/ z.string(),
		pan: /*#__PURE__*/ z.string(),
		drug_licence_numbers: /*#__PURE__*/ z.string(),
		has_drug_licence: /*#__PURE__*/ z.string(),
		has_gst: /*#__PURE__*/ z.string(),
		business_type: /*#__PURE__*/ z.string(),
		medicine_system: /*#__PURE__*/ z.string(),
		order_value: /*#__PURE__*/ z.string(),
		buy_timeline: /*#__PURE__*/ z.string(),
		product_ranges: /*#__PURE__*/ z.string(),
		dosage_forms: /*#__PURE__*/ z.string(),
		stage: /*#__PURE__*/ z.string(),
		temperature: /*#__PURE__*/ z.string(),
		lost_reason: /*#__PURE__*/ z.string(),
		next_follow_up: /*#__PURE__*/ z.string(),
		notes: /*#__PURE__*/ z.string(),
		owner_mobile: /*#__PURE__*/ z.string(),
		owner_email: /*#__PURE__*/ z.string()
	})
	.partial();
