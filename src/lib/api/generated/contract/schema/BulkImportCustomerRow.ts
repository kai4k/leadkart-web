/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportCustomerRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportCustomerRow = /*#__PURE__*/ z
	.object({
		source_key: z.string(),
		name: z.string(),
		contact_person: z.string(),
		address_line1: z.string(),
		address_line2: z.string(),
		city: z.string(),
		district: z.string(),
		pincode: z.string(),
		state: z.string(),
		gstin: z.string(),
		pan: z.string(),
		drug_licence_numbers: z.string(),
		phone: z.string(),
		email: z.string(),
		credit_limit: z.string(),
		terms_days: z.string(),
		business_type: z.string(),
		medicine_system: z.string()
	})
	.partial();
