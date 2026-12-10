/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseReceiptLineRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseReceiptLineRequest = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.enum(['product', 'material']),
		item_id: /*#__PURE__*/ z.string().uuid(),
		po_line_no: /*#__PURE__*/ z.number().int().optional(),
		batch_number: /*#__PURE__*/ z.string().max(100).optional(),
		mfg_date: /*#__PURE__*/ z.string().optional(),
		expiry_date: /*#__PURE__*/ z.string().optional(),
		mrp_paise: /*#__PURE__*/ z.number().int().optional(),
		rate_paise: /*#__PURE__*/ z.number().int().optional(),
		received_qty: /*#__PURE__*/ z.number().int().optional(),
		free_qty: /*#__PURE__*/ z.number().int().optional(),
		rejected_qty: /*#__PURE__*/ z.number().int().optional(),
		manufacturer_name: /*#__PURE__*/ z.string().max(200).optional(),
		manufacturing_licence_number: /*#__PURE__*/ z.string().max(100).optional()
	})
	.passthrough();
