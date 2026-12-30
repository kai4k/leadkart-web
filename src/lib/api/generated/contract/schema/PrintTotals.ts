/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintTotals` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintTotals = /*#__PURE__*/ z
	.object({
		subtotal_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int(),
		round_off_paise: /*#__PURE__*/ z.number().int(),
		grand_total_paise: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
