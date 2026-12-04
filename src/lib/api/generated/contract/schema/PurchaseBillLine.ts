/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBillLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBillLine = /*#__PURE__*/ z
	.object({
		grn_id: z.string().uuid(),
		grn_line_no: z.number().int(),
		kind: z.string(),
		item_id: z.string().uuid(),
		description: z.string(),
		hsn: z.string().optional(),
		gst_rate_bps: z.number().int(),
		qty: z.number().int(),
		rate_paise: z.number().int(),
		taxable_paise: z.number().int(),
		cgst_paise: z.number().int(),
		sgst_paise: z.number().int(),
		igst_paise: z.number().int()
	})
	.passthrough();
