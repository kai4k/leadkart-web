/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReceivableDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReceivableDto = /*#__PURE__*/ z
	.object({
		document_kind: /*#__PURE__*/ z.enum(['invoice', 'opening']),
		document_id: /*#__PURE__*/ z.string().uuid(),
		invoice_id: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		order_id: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		opening_receivable_id: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.null()
		]),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		customer_phone_e164: /*#__PURE__*/ z.string().optional(),
		invoice_number: /*#__PURE__*/ z.string(),
		issued_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		due_on: /*#__PURE__*/ z.string(),
		status: /*#__PURE__*/ z.enum(['paid', 'not_due', 'due_soon', 'due_today', 'overdue']),
		days_past_due: /*#__PURE__*/ z.number().int().gte(0),
		bucket: /*#__PURE__*/ z.enum(['not_due', '1-30', '31-60', '61-90', '90+']),
		billed_paise: /*#__PURE__*/ z.number().int(),
		received_paise: /*#__PURE__*/ z.number().int(),
		credited_paise: /*#__PURE__*/ z.number().int(),
		written_off_paise: /*#__PURE__*/ z.number().int(),
		charges_paise: /*#__PURE__*/ z.number().int().gte(0),
		outstanding_paise: /*#__PURE__*/ z.number().int(),
		applied_in_paise: /*#__PURE__*/ z.number().int().gte(0),
		applied_out_paise: /*#__PURE__*/ z.number().int().gte(0),
		customer_credit_to_apply_paise: /*#__PURE__*/ z.number().int().gte(0),
		settling: /*#__PURE__*/ z.boolean(),
		in_cheques_paise: /*#__PURE__*/ z.number().int(),
		last_reminded_at: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()])
	})
	.passthrough();
