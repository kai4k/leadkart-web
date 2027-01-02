/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseCreditNoteTaxRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseCreditNoteTaxRequest = /*#__PURE__*/ z
	.object({
		gst_rate_bps: /*#__PURE__*/ z.number().int(),
		taxable_paise: /*#__PURE__*/ z.number().int().gte(0),
		cgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		sgst_paise: /*#__PURE__*/ z.number().int().gte(0),
		igst_paise: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
