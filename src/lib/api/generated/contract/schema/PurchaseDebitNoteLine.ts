/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseDebitNoteLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseDebitNoteLine = /*#__PURE__*/ z
	.object({
		line_no: /*#__PURE__*/ z.number().int(),
		product_id: /*#__PURE__*/ z.string().uuid().optional(),
		batch_id: /*#__PURE__*/ z.string().uuid().optional(),
		grn_id: /*#__PURE__*/ z.string().uuid().optional(),
		grn_line_no: /*#__PURE__*/ z.number().int().optional(),
		bill_line_no: /*#__PURE__*/ z.number().int().optional(),
		description: /*#__PURE__*/ z.string().max(200),
		hsn: /*#__PURE__*/ z.string().optional(),
		gst_rate_bps: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.literal(0),
			/*#__PURE__*/ z.literal(500),
			/*#__PURE__*/ z.literal(1800),
			/*#__PURE__*/ z.literal(4000)
		]),
		qty: /*#__PURE__*/ z.number().int().gte(1),
		rate_paise: /*#__PURE__*/ z.number().int().gte(1),
		taxable_paise: /*#__PURE__*/ z.number().int(),
		cgst_paise: /*#__PURE__*/ z.number().int(),
		sgst_paise: /*#__PURE__*/ z.number().int(),
		igst_paise: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
