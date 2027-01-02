/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `StatementEntryDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const StatementEntryDto = /*#__PURE__*/ z.object({
	date: /*#__PURE__*/ z.string(),
	kind: /*#__PURE__*/ z.enum([
		'invoice',
		'opening',
		'credit_note',
		'cancellation_note',
		'debit_note',
		'cheque_payment',
		'refund',
		'refund_reversal',
		'cheque_return',
		'cheque_clearing_undone',
		'bounce_charge',
		'write_off',
		'write_off_reversed',
		'receipt',
		'advance_refund',
		'advance_refund_reversed',
		'application',
		'application_reversed'
	]),
	document_kind: /*#__PURE__*/ z.enum(['invoice', 'opening', 'credit_note', 'receipt']),
	document_id: /*#__PURE__*/ z.string().uuid(),
	number: /*#__PURE__*/ z.string(),
	narration: /*#__PURE__*/ z.string(),
	debit_paise: /*#__PURE__*/ z.number().int().gte(0),
	credit_paise: /*#__PURE__*/ z.number().int().gte(0),
	applied_paise: /*#__PURE__*/ z.number().int().gte(1).optional(),
	balance_paise: /*#__PURE__*/ z.number().int()
});
