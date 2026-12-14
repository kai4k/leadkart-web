/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseOrderLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseOrderLine = /*#__PURE__*/ z
	.object({
		line_no: /*#__PURE__*/ z.number().int(),
		kind: /*#__PURE__*/ z.enum(['product', 'material']),
		item_id: /*#__PURE__*/ z.string().uuid(),
		description: /*#__PURE__*/ z.string(),
		hsn: /*#__PURE__*/ z.string().optional(),
		gst_rate_bps: /*#__PURE__*/ z.number().int(),
		ordered_qty: /*#__PURE__*/ z.number().int(),
		free_qty: /*#__PURE__*/ z.number().int(),
		rate_paise: /*#__PURE__*/ z.number().int(),
		received_qty: /*#__PURE__*/ z.number().int(),
		received_free_qty: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
