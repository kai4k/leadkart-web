/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseReceiptLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseReceiptLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int(),
		kind: z.enum(['product', 'material']),
		item_id: z.string().uuid(),
		description: z.string(),
		po_line_no: z.number().int(),
		hsn: z.string().optional(),
		gst_rate_bps: z.number().int(),
		batch_number: z.string().optional(),
		mfg_date: z.string().optional(),
		expiry_date: z.string().optional(),
		mrp_paise: z.number().int(),
		rate_paise: z.number().int(),
		received_qty: z.number().int(),
		free_qty: z.number().int(),
		rejected_qty: z.number().int(),
		batch_id: z.string().uuid().optional(),
		billed_qty: z.number().int()
	})
	.passthrough();
