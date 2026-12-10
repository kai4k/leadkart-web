/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchasePayableRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchasePayableRow = /*#__PURE__*/ z
	.object({
		kind: z.enum(['bill', 'opening_bill']),
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		invoice_no: z.string(),
		bill_date: z.string(),
		due_on: z.string(),
		review: z.enum(['ok', 'needs_review']),
		total_paise: z.number().int(),
		outstanding_paise: z.number().int(),
		days_past_due: z.number().int()
	})
	.passthrough();
