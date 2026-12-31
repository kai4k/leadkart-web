/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `OpeningReceivableDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CreditNoteDto } from './CreditNoteDto';
import { MissingFieldGap } from './MissingFieldGap';

export const OpeningReceivableDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		customer_phone_e164: /*#__PURE__*/ z.string().optional(),
		kind: /*#__PURE__*/ z.enum(['bill', 'difference', 'on_account']),
		number: /*#__PURE__*/ z.string(),
		bill_date: /*#__PURE__*/ z.string(),
		due_on: /*#__PURE__*/ z.string(),
		terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365),
		bill_amount_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
		open_paise: /*#__PURE__*/ z.number().int(),
		applied_in_paise: /*#__PURE__*/ z.number().int().gte(0),
		applied_out_paise: /*#__PURE__*/ z.number().int().gte(0),
		outstanding_paise: /*#__PURE__*/ z.number().int(),
		status: /*#__PURE__*/ z.enum([
			'paid',
			'not_due',
			'due_soon',
			'due_today',
			'overdue',
			'on_account',
			'cancelled'
		]),
		days_past_due: /*#__PURE__*/ z.number().int().gte(0),
		bucket: /*#__PURE__*/ z.enum(['not_due', '1-30', '31-60', '61-90', '90+']).optional(),
		import_id: /*#__PURE__*/ z.string().uuid(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		missing_fields: /*#__PURE__*/ z.array(MissingFieldGap),
		credit_notes: /*#__PURE__*/ z.array(CreditNoteDto),
		cancelled_at: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		cancel_reason: /*#__PURE__*/ z.string()
	})
	.passthrough();
