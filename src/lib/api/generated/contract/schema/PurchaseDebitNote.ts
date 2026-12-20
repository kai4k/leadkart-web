/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNote` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseDebitNoteFailure } from './PurchaseDebitNoteFailure';
import { PurchaseDebitNoteLine } from './PurchaseDebitNoteLine';

export const PurchaseDebitNote = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		supplier_name: /*#__PURE__*/ z.string(),
		bill_id: /*#__PURE__*/ z.string().uuid().optional(),
		reason: /*#__PURE__*/ z.enum(['expired', 'damaged', 'short', 'rate_difference']),
		supplier_credit_ref: /*#__PURE__*/ z.string(),
		lines: /*#__PURE__*/ z.array(PurchaseDebitNoteLine),
		taxable_paise: /*#__PURE__*/ z.number().int().optional(),
		cgst_paise: /*#__PURE__*/ z.number().int().optional(),
		sgst_paise: /*#__PURE__*/ z.number().int().optional(),
		igst_paise: /*#__PURE__*/ z.number().int().optional(),
		round_off_paise: /*#__PURE__*/ z.number().int(),
		amount_paise: /*#__PURE__*/ z.number().int(),
		unapplied_paise: /*#__PURE__*/ z.number().int().gte(0),
		version: /*#__PURE__*/ z.number().int().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		status: /*#__PURE__*/ z.enum(['pending', 'issued', 'failed']),
		stalled: /*#__PURE__*/ z.boolean(),
		failure: /*#__PURE__*/ PurchaseDebitNoteFailure.optional()
	})
	.passthrough();
