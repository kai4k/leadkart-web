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
		id: z.string().uuid(),
		name: z.string(),
		kind: z.enum(['manufacturer', 'packing', 'supplier', 'other']),
		gstin: z.string().optional(),
		pan: z.string().optional(),
		state_code: z.string(),
		address: z.string().optional(),
		phone: z.string().optional(),
		email: z.string().optional(),
		payment_terms_days: z.number().int().optional(),
		msme_udyam: z.string().optional(),
		msme_category: z.enum(['', 'micro', 'small', 'medium']).optional(),
		drug_licence: z.string().optional(),
		mfg_licence: z.string().optional(),
		missing_fields: z.array(MissingFieldGap),
		incomplete: z.boolean(),
		is_active: z.boolean(),
		outstanding_paise: z.number().int().optional(),
		on_account_paise: z.number().int().optional(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
