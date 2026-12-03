/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBill` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseBillLine } from './PurchaseBillLine';

export const PurchaseBill = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		invoice_no: z.string(),
		fiscal_year: z.string(),
		bill_date: z.string(),
		due_on: z.string(),
		review: z.enum(['ok', 'needs_review']),
		itc_eligible: z.boolean(),
		supplier_state: z.string().optional(),
		company_state: z.string().optional(),
		lines: z.array(PurchaseBillLine),
		taxable_paise: z.number().int(),
		cgst_paise: z.number().int(),
		sgst_paise: z.number().int(),
		igst_paise: z.number().int(),
		round_off_paise: z.number().int().gte(-100).lte(100).optional(),
		total_paise: z.number().int(),
		paid_paise: z.number().int(),
		debited_paise: z.number().int(),
		outstanding_paise: z.number().int(),
		created_by_membership_id: z.string().uuid().optional(),
		variance_accepted_by_membership_id: z.string().uuid().optional(),
		variance_accepted_at: z.string().datetime({ offset: true }).optional(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
