/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseOrderLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseOrderLine = /*#__PURE__*/ z
	.object({
		line_no: z.number().int(),
		kind: z.enum(['product', 'material']),
		item_id: z.string().uuid(),
		description: z.string(),
		hsn: z.string().optional(),
		gst_rate_bps: z.number().int(),
		ordered_qty: z.number().int(),
		free_qty: z.number().int(),
		rate_paise: z.number().int(),
		received_qty: z.number().int(),
		received_free_qty: z.number().int()
	})
	.passthrough();
