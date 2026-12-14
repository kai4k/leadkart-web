/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseSupplier` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MissingFieldGap } from './MissingFieldGap';

export const PurchaseSupplier = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string(),
		kind: /*#__PURE__*/ z.enum(['manufacturer', 'packing', 'supplier', 'other']),
		gstin: /*#__PURE__*/ z.string().optional(),
		pan: /*#__PURE__*/ z.string().optional(),
		state_code: /*#__PURE__*/ z.string(),
		address: /*#__PURE__*/ z.string().optional(),
		phone: /*#__PURE__*/ z.string().optional(),
		email: /*#__PURE__*/ z.string().optional(),
		payment_terms_days: /*#__PURE__*/ z.number().int().optional(),
		msme_udyam: /*#__PURE__*/ z.string().optional(),
		msme_category: /*#__PURE__*/ z.enum(['', 'micro', 'small', 'medium']).optional(),
		drug_licence: /*#__PURE__*/ z.string().optional(),
		mfg_licence: /*#__PURE__*/ z.string().optional(),
		missing_fields: /*#__PURE__*/ z.array(MissingFieldGap),
		incomplete: /*#__PURE__*/ z.boolean(),
		is_active: /*#__PURE__*/ z.boolean(),
		outstanding_paise: /*#__PURE__*/ z.number().int().optional(),
		on_account_paise: /*#__PURE__*/ z.number().int().optional(),
		version: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
