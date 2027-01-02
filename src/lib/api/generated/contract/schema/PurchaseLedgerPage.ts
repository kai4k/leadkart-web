/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseLedgerPage` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseLedgerPage = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					kind: /*#__PURE__*/ z.enum([
						'bill',
						'payment',
						'debit_note',
						'bill_cancellation',
						'payment_cancellation',
						'debit_note_cancellation',
						'opening_bill',
						'opening_on_account'
					]),
					document_id: /*#__PURE__*/ z.string().uuid(),
					number: /*#__PURE__*/ z.string(),
					date: /*#__PURE__*/ z.string(),
					debit_paise: /*#__PURE__*/ z.number().int(),
					credit_paise: /*#__PURE__*/ z.number().int(),
					created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
