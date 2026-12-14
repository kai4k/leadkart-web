/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallanLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseChallanLine = /*#__PURE__*/ z
	.object({
		line_no: /*#__PURE__*/ z.number().int(),
		material_id: /*#__PURE__*/ z.string().uuid(),
		description: /*#__PURE__*/ z.string(),
		hsn: /*#__PURE__*/ z.string().optional(),
		uqc: /*#__PURE__*/ z.string(),
		gst_rate_bps: /*#__PURE__*/ z.number().int().optional(),
		goods_type: /*#__PURE__*/ z.enum(['inputs', 'capital_goods']).optional(),
		qty_sent: /*#__PURE__*/ z.number().int(),
		value_paise: /*#__PURE__*/ z.number().int(),
		qty_returned: /*#__PURE__*/ z.number().int(),
		qty_consumed: /*#__PURE__*/ z.number().int(),
		qty_lost: /*#__PURE__*/ z.number().int().optional(),
		balance: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
