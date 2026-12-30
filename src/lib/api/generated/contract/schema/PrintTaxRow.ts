/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintTaxRow` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintTaxRow = /*#__PURE__*/ z
	.object({
		hsn: /*#__PURE__*/ z.string(),
		rate_bps: /*#__PURE__*/ z.number().int(),
		taxable_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int(),
		tax_paise: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
