/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreditNoteDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { CreditNoteLineDto } from './CreditNoteLineDto';
import { CreditNoteRestockDto } from './CreditNoteRestockDto';

export const CreditNoteDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		order_id: /*#__PURE__*/ z.string().uuid().optional(),
		invoice_id: /*#__PURE__*/ z.string().uuid().optional(),
		number_display: /*#__PURE__*/ z.string(),
		kind: /*#__PURE__*/ z.enum(['credit_note', 'cancellation_note']),
		reason: /*#__PURE__*/ z.string(),
		taxable_value_paise: /*#__PURE__*/ z.number().int().gte(0),
		cgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		sgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		igst_paise: /*#__PURE__*/ z.number().int().gte(0),
		round_off_paise: /*#__PURE__*/ z.number().int().gte(-50).lte(50),
		amount_paise: /*#__PURE__*/ z.number().int(),
		lines: /*#__PURE__*/ z.array(CreditNoteLineDto).min(1),
		issued_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		restock: /*#__PURE__*/ CreditNoteRestockDto.optional()
	})
	.passthrough();
