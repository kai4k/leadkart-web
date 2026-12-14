/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportSupplierRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportSupplierRow = /*#__PURE__*/ z.object({
	source_key: /*#__PURE__*/ z.string(),
	name: /*#__PURE__*/ z.string(),
	kind: /*#__PURE__*/ z.string().optional(),
	address_1: /*#__PURE__*/ z.string().optional(),
	address_2: /*#__PURE__*/ z.string().optional(),
	address_3: /*#__PURE__*/ z.string().optional(),
	city: /*#__PURE__*/ z.string().optional(),
	pincode: /*#__PURE__*/ z.string().optional(),
	state: /*#__PURE__*/ z.string().optional(),
	gstin: /*#__PURE__*/ z.string().optional(),
	pan: /*#__PURE__*/ z.string().optional(),
	drug_licence: /*#__PURE__*/ z.string().optional(),
	mfg_licence: /*#__PURE__*/ z.string().optional(),
	phone: /*#__PURE__*/ z.string().optional(),
	email: /*#__PURE__*/ z.string().optional(),
	payment_terms_days: /*#__PURE__*/ z.string().optional(),
	status: /*#__PURE__*/ z.string().optional()
});
