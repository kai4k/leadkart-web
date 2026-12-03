/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNote` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseDebitNoteLine } from './PurchaseDebitNoteLine';

export const PurchaseDebitNote = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		bill_id: z.string().uuid().optional(),
		reason: z.enum(['expired', 'damaged', 'short', 'rate_difference']),
		supplier_credit_ref: z.string(),
		lines: z.array(PurchaseDebitNoteLine),
		taxable_paise: z.number().int().optional(),
		cgst_paise: z.number().int().optional(),
		sgst_paise: z.number().int().optional(),
		igst_paise: z.number().int().optional(),
		amount_paise: z.number().int(),
		version: z.number().int().optional(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
