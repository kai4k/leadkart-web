/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillPreview` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseBillCharge } from './PurchaseBillCharge';
import { PurchaseBillLine } from './PurchaseBillLine';

export const PurchaseBillPreview = /*#__PURE__*/ z
	.object({
		itc_eligible: /*#__PURE__*/ z.boolean(),
		supplier_state: /*#__PURE__*/ z.string(),
		company_state: /*#__PURE__*/ z.string(),
		lines: /*#__PURE__*/ z.array(PurchaseBillLine),
		taxable_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int(),
		round_off_paise: /*#__PURE__*/ z.number().int(),
		charges: /*#__PURE__*/ z.array(PurchaseBillCharge),
		discount_paise: /*#__PURE__*/ z.number().int(),
		charges_taxable_paise: /*#__PURE__*/ z.number().int(),
		charges_exempt_paise: /*#__PURE__*/ z.number().int(),
		tcs_paise: /*#__PURE__*/ z.number().int(),
		total_paise: /*#__PURE__*/ z.number().int(),
		computed_total_paise: /*#__PURE__*/ z.number().int(),
		invoice_total_tolerance_paise: /*#__PURE__*/ z.number().int(),
		invoice_total_within_tolerance: /*#__PURE__*/ z.boolean().optional()
	})
	.passthrough();
