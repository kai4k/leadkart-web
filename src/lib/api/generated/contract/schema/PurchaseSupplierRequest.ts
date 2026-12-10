/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseSupplierRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseSupplierRequest = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string().max(200),
		kind: /*#__PURE__*/ z.enum(['manufacturer', 'packing', 'supplier', 'other']),
		gstin: /*#__PURE__*/ z.string().min(15).max(15),
		pan: /*#__PURE__*/ z.string().min(10).max(10),
		state_code: /*#__PURE__*/ z.string().min(2).max(2),
		address: /*#__PURE__*/ z.string().max(500),
		phone: /*#__PURE__*/ z.string().max(30),
		email: /*#__PURE__*/ z.string().max(200),
		payment_terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365),
		msme_udyam: /*#__PURE__*/ z.string().max(30),
		msme_category: /*#__PURE__*/ z.enum(['', 'micro', 'small', 'medium']),
		drug_licence: /*#__PURE__*/ z.string().max(100),
		mfg_licence: /*#__PURE__*/ z.string().max(100)
	})
	.partial()
	.passthrough();
