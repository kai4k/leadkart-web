/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseReceiptLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseReceiptLineRequest = /*#__PURE__*/ z
	.object({
		kind: z.enum(['product', 'material']),
		item_id: z.string().uuid(),
		po_line_no: z.number().int().optional(),
		batch_number: z.string().max(100).optional(),
		mfg_date: z.string().optional(),
		expiry_date: z.string().optional(),
		mrp_paise: z.number().int().optional(),
		rate_paise: z.number().int().optional(),
		received_qty: z.number().int().optional(),
		free_qty: z.number().int().optional(),
		rejected_qty: z.number().int().optional(),
		manufacturer_name: z.string().max(200).optional(),
		manufacturing_licence_number: z.string().max(100).optional()
	})
	.passthrough();
