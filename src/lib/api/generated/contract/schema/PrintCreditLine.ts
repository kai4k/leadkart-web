/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintCreditLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintCreditLine = /*#__PURE__*/ z
	.object({
		no: /*#__PURE__*/ z.number().int(),
		description: /*#__PURE__*/ z.string(),
		hsn: /*#__PURE__*/ z.string(),
		gst_rate_bps: /*#__PURE__*/ z.number().int(),
		taxable_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
