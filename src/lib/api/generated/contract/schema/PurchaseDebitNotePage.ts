/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNotePage` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { PurchaseDebitNoteFailure } from './PurchaseDebitNoteFailure';

export const PurchaseDebitNotePage = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					number: /*#__PURE__*/ z.string(),
					supplier_id: /*#__PURE__*/ z.string().uuid(),
					supplier_name: /*#__PURE__*/ z.string(),
					bill_id: /*#__PURE__*/ z.string().uuid().optional(),
					reason: /*#__PURE__*/ z.string(),
					supplier_credit_ref: /*#__PURE__*/ z.string(),
					amount_paise: /*#__PURE__*/ z.number().int(),
					note_date: /*#__PURE__*/ z.string(),
					created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
					status: /*#__PURE__*/ z.enum(['pending', 'issued', 'failed', 'cancelled']),
					stalled: /*#__PURE__*/ z.boolean(),
					failure: /*#__PURE__*/ PurchaseDebitNoteFailure.optional()
				})
				.passthrough()
		),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
