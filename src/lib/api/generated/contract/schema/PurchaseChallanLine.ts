/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallanLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseChallanLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int(),
		material_id: z.string().uuid(),
		description: z.string(),
		hsn: z.string().optional(),
		uqc: z.string(),
		gst_rate_bps: z.number().int().optional(),
		goods_type: z.enum(['inputs', 'capital_goods']).optional(),
		qty_sent: z.number().int(),
		value_paise: z.number().int(),
		qty_returned: z.number().int(),
		qty_consumed: z.number().int(),
		qty_lost: z.number().int().optional(),
		balance: z.number().int()
	})
	.passthrough();
