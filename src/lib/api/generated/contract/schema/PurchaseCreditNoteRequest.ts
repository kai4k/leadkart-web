/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseCreditNoteRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { PurchaseCreditNoteTaxRequest } from './PurchaseCreditNoteTaxRequest';

export const PurchaseCreditNoteRequest = /*#__PURE__*/ z
	.object({
		supplier_credit_ref: /*#__PURE__*/ z.string().max(100),
		credit_note_date: /*#__PURE__*/ z.string(),
		amount_paise: /*#__PURE__*/ z.number().int().gte(1),
		tax: /*#__PURE__*/ z.array(PurchaseCreditNoteTaxRequest).min(1)
	})
	.passthrough();
