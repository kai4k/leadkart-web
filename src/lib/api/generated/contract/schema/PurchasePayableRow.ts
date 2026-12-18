/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchasePayableRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchasePayableRow = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['bill', 'opening_bill']),
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		supplier_name: /*#__PURE__*/ z.string(),
		invoice_no: /*#__PURE__*/ z.string(),
		bill_date: /*#__PURE__*/ z.string(),
		due_on: /*#__PURE__*/ z.string(),
		review: /*#__PURE__*/ z.enum(['ok', 'needs_review']),
		total_paise: /*#__PURE__*/ z.number().int(),
		outstanding_paise: /*#__PURE__*/ z.number().int(),
		days_past_due: /*#__PURE__*/ z.number().int(),
		supplier_credit_paise: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
