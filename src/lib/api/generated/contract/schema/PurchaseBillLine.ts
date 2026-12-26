/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBillLine = /*#__PURE__*/ z
	.object({
		grn_id: /*#__PURE__*/ z.string().uuid(),
		grn_line_no: /*#__PURE__*/ z.number().int(),
		kind: /*#__PURE__*/ z.string(),
		item_id: /*#__PURE__*/ z.string().uuid(),
		description: /*#__PURE__*/ z.string(),
		hsn: /*#__PURE__*/ z.string().optional(),
		gst_rate_bps: /*#__PURE__*/ z.number().int(),
		qty: /*#__PURE__*/ z.number().int(),
		rate_paise: /*#__PURE__*/ z.number().int(),
		gross_paise: /*#__PURE__*/ z.number().int(),
		trade_discount_bps: /*#__PURE__*/ z.number().int(),
		scheme_discount_paise: /*#__PURE__*/ z.number().int(),
		cash_discount_bps: /*#__PURE__*/ z.number().int(),
		discount_paise: /*#__PURE__*/ z.number().int(),
		taxable_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int(),
		debitable_qty: /*#__PURE__*/ z.number().int().optional()
	})
	.passthrough();
