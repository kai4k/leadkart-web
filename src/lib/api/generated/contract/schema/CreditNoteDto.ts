/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreditNoteDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CreditNoteLineDto } from './CreditNoteLineDto';

export const CreditNoteDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		order_id: z.string().uuid(),
		invoice_id: z.string().uuid(),
		number_display: z.string(),
		kind: z.enum(['credit_note', 'cancellation_note']),
		reason: z.string(),
		taxable_value_paise: z.number().int().gte(1),
		cgst_paise: z.number().int().gte(0),
		sgst_paise: z.number().int().gte(0),
		igst_paise: z.number().int().gte(0),
		round_off_paise: z.number().int().gte(-50).lte(50),
		amount_paise: z.number().int(),
		lines: z.array(CreditNoteLineDto).min(1),
		issued_at: z.string().datetime({ offset: true })
	})
	.passthrough();
