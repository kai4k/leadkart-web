/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintDebitNoteLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintDebitNoteLine = /*#__PURE__*/ z
	.object({
		description: /*#__PURE__*/ z.string(),
		hsn: /*#__PURE__*/ z.string(),
		batch_number: /*#__PURE__*/ z.string(),
		quantity: /*#__PURE__*/ z.number().int(),
		rate_paise: /*#__PURE__*/ z.number().int(),
		gst_rate_bps: /*#__PURE__*/ z.number().int(),
		taxable_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int(),
		amount_paise: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
