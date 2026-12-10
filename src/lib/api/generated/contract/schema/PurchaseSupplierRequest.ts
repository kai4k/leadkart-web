/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseSupplierRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseSupplierRequest = /*#__PURE__*/ z
	.object({
		name: z.string().max(200),
		kind: z.enum(['manufacturer', 'packing', 'supplier', 'other']),
		gstin: z.string().min(15).max(15),
		pan: z.string().min(10).max(10),
		state_code: z.string().min(2).max(2),
		address: z.string().max(500),
		phone: z.string().max(30),
		email: z.string().max(200),
		payment_terms_days: z.number().int().gte(0).lte(365),
		msme_udyam: z.string().max(30),
		msme_category: z.enum(['', 'micro', 'small', 'medium']),
		drug_licence: z.string().max(100),
		mfg_licence: z.string().max(100)
	})
	.partial()
	.passthrough();
