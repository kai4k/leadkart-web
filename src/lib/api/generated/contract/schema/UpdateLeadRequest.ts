/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdateLeadRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { GstStateCode } from './GstStateCode';

export const UpdateLeadRequest = /*#__PURE__*/ z
	.object({
		contact_name: z.string().max(200),
		phone_e164: z.string(),
		city: z.string(),
		district: z.string(),
		state_code: z.union([GstStateCode, z.string()]),
		pincode: z.string(),
		business_type: z.enum(['', 'PCD', 'ThirdParty']),
		medicine_system: z.enum(['', 'Allopathic', 'Ayurvedic']),
		gstin: z.string(),
		address_line1: z.string().max(200),
		address_line2: z.string().max(200),
		drug_licence_numbers: z.string().max(200),
		contact_person: z.string().max(200)
	})
	.partial();
