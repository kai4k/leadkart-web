/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateUnverifiedContactRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateUnverifiedContactRequest = /*#__PURE__*/ z
	.object({
		contact_name: /*#__PURE__*/ z.string().min(2).max(200),
		mobile_e164: /*#__PURE__*/ z.string().regex(/^\+91[0-9]{10}$/),
		email: /*#__PURE__*/ z.string().optional(),
		pincode: /*#__PURE__*/ z.string().regex(/^[0-9]{6}$/),
		city: /*#__PURE__*/ z.string(),
		district: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.string(),
		street: /*#__PURE__*/ z.string().optional(),
		has_drug_licence: /*#__PURE__*/ z.boolean(),
		has_gst: /*#__PURE__*/ z.boolean(),
		gst_number: /*#__PURE__*/ z.string().optional(),
		has_pan: /*#__PURE__*/ z.boolean(),
		pan_number: /*#__PURE__*/ z.string().optional(),
		business_type: /*#__PURE__*/ z.enum(['PCD', 'ThirdParty']),
		medicine_system: /*#__PURE__*/ z.enum(['Allopathic', 'Ayurvedic']),
		product_ranges: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		dosage_forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		order_value: /*#__PURE__*/ z.enum(['Below5000', 'Upto25000', 'Upto50000', 'Above50000']),
		buy_timeline: /*#__PURE__*/ z.enum(['WithinWeek', 'Within15Days', 'WithinMonth'])
	})
	.passthrough();
