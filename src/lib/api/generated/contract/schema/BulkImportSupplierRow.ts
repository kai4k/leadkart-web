/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportSupplierRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportSupplierRow = /*#__PURE__*/ z.object({
	source_key: z.string(),
	name: z.string(),
	kind: z.string().optional(),
	address_1: z.string().optional(),
	address_2: z.string().optional(),
	address_3: z.string().optional(),
	city: z.string().optional(),
	pincode: z.string().optional(),
	state: z.string().optional(),
	gstin: z.string().optional(),
	pan: z.string().optional(),
	drug_licence: z.string().optional(),
	mfg_licence: z.string().optional(),
	phone: z.string().optional(),
	email: z.string().optional(),
	payment_terms_days: z.string().optional(),
	status: z.string().optional()
});
