/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreditNoteLineDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { CreditNoteReturnDto } from './CreditNoteReturnDto';

export const CreditNoteLineDto = /*#__PURE__*/ z
	.object({
		line: /*#__PURE__*/ z.number().int().gte(0),
		product_id: /*#__PURE__*/ z.string().uuid(),
		hsn_code: /*#__PURE__*/ z.string().min(4),
		gst_rate_bps: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.literal(0),
			/*#__PURE__*/ z.literal(500),
			/*#__PURE__*/ z.literal(1200),
			/*#__PURE__*/ z.literal(1800),
			/*#__PURE__*/ z.literal(2800),
			/*#__PURE__*/ z.literal(4000)
		]),
		taxable_value_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int(),
		returns: /*#__PURE__*/ z.array(CreditNoteReturnDto)
	})
	.passthrough();
