/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillComputedParts` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBillComputedParts = /*#__PURE__*/ z
	.object({
		lines_taxable_paise: /*#__PURE__*/ z.number().int(),
		discount_paise: /*#__PURE__*/ z.number().int(),
		charges_taxable_paise: /*#__PURE__*/ z.number().int(),
		charges_exempt_paise: /*#__PURE__*/ z.number().int(),
		tax_paise: /*#__PURE__*/ z.number().int(),
		tcs_paise: /*#__PURE__*/ z.number().int(),
		round_off_paise: /*#__PURE__*/ z.number().int(),
		total_paise: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
