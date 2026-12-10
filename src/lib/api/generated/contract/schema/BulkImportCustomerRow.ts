/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportCustomerRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportCustomerRow = /*#__PURE__*/ z
	.object({
		source_key: /*#__PURE__*/ z.string(),
		name: /*#__PURE__*/ z.string(),
		contact_person: /*#__PURE__*/ z.string(),
		address_line1: /*#__PURE__*/ z.string(),
		address_line2: /*#__PURE__*/ z.string(),
		city: /*#__PURE__*/ z.string(),
		district: /*#__PURE__*/ z.string(),
		pincode: /*#__PURE__*/ z.string(),
		state: /*#__PURE__*/ z.string(),
		gstin: /*#__PURE__*/ z.string(),
		pan: /*#__PURE__*/ z.string(),
		drug_licence_numbers: /*#__PURE__*/ z.string(),
		phone: /*#__PURE__*/ z.string(),
		email: /*#__PURE__*/ z.string(),
		credit_limit: /*#__PURE__*/ z.string(),
		terms_days: /*#__PURE__*/ z.string(),
		business_type: /*#__PURE__*/ z.string(),
		medicine_system: /*#__PURE__*/ z.string()
	})
	.partial();
