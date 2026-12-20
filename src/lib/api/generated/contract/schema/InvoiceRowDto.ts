/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `InvoiceRowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const InvoiceRowDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		number_display: /*#__PURE__*/ z.string(),
		issued_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		order_id: /*#__PURE__*/ z.string().uuid(),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		buyer_gstin: /*#__PURE__*/ z.string(),
		place_of_supply: /*#__PURE__*/ z.string(),
		taxable_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int(),
		round_off_paise: /*#__PURE__*/ z.number().int(),
		grand_total_paise: /*#__PURE__*/ z.number().int(),
		outstanding_paise: /*#__PURE__*/ z.number().int(),
		due_on: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.enum(['open', 'overdue', 'paid', 'cancelled'])
	})
	.passthrough();
