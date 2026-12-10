/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseGoodsReceiptRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseReceiptLineRequest } from './PurchaseReceiptLineRequest';

export const PurchaseGoodsReceiptRequest = /*#__PURE__*/ z
	.object({
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		purchase_order_id: /*#__PURE__*/ z.string().uuid().optional(),
		supplier_ref: /*#__PURE__*/ z.string().max(100),
		received_on: /*#__PURE__*/ z.string(),
		notes: /*#__PURE__*/ z.string().max(1000).optional(),
		lines: /*#__PURE__*/ z.array(PurchaseReceiptLineRequest).min(1).max(200)
	})
	.passthrough();
