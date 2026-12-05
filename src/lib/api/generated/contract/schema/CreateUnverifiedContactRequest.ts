/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateUnverifiedContactRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateUnverifiedContactRequest = /*#__PURE__*/ z
	.object({
		contact_name: z.string().min(2).max(200),
		mobile_e164: z.string().regex(/^\+91[0-9]{10}$/),
		email: z.string().optional(),
		pincode: z.string().regex(/^[0-9]{6}$/),
		city: z.string(),
		district: z.string(),
		state: z.string(),
		street: z.string().optional(),
		has_drug_licence: z.boolean(),
		has_gst: z.boolean(),
		gst_number: z.string().optional(),
		has_pan: z.boolean(),
		pan_number: z.string().optional(),
		business_type: z.enum(['PCD', 'ThirdParty']),
		medicine_system: z.enum(['Allopathic', 'Ayurvedic']),
		product_ranges: z.array(z.string()).optional(),
		dosage_forms: z.array(z.string()).optional(),
		order_value: z.enum(['Below5000', 'Upto25000', 'Upto50000', 'Above50000']),
		buy_timeline: z.enum(['WithinWeek', 'Within15Days', 'WithinMonth'])
	})
	.passthrough();
