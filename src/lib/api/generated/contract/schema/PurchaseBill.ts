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
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		supplier_name: /*#__PURE__*/ z.string(),
		invoice_no: /*#__PURE__*/ z.string(),
		fiscal_year: /*#__PURE__*/ z.string(),
		bill_date: /*#__PURE__*/ z.string(),
		due_on: /*#__PURE__*/ z.string(),
		review: /*#__PURE__*/ z.enum(['ok', 'needs_review']),
		itc_eligible: /*#__PURE__*/ z.boolean(),
		supplier_state: /*#__PURE__*/ z.string().optional(),
		company_state: /*#__PURE__*/ z.string().optional(),
		lines: /*#__PURE__*/ z.array(PurchaseBillLine),
		taxable_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int(),
		round_off_paise: /*#__PURE__*/ z.number().int().gte(-100).lte(100).optional(),
		total_paise: /*#__PURE__*/ z.number().int(),
		paid_paise: /*#__PURE__*/ z.number().int(),
		debited_paise: /*#__PURE__*/ z.number().int(),
		outstanding_paise: /*#__PURE__*/ z.number().int(),
		created_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		variance_accepted_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		variance_accepted_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		version: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
