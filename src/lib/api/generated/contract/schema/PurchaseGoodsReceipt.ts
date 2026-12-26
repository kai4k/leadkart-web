/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseGoodsReceipt` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseLinkedDoc } from './PurchaseLinkedDoc';
import { PurchaseReceiptCancellation } from './PurchaseReceiptCancellation';
import { PurchaseReceiptFailure } from './PurchaseReceiptFailure';
import { PurchaseReceiptLine } from './PurchaseReceiptLine';

export const PurchaseGoodsReceipt = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		supplier_id: /*#__PURE__*/ z.string().uuid(),
		supplier_name: /*#__PURE__*/ z.string(),
		purchase_order_id: /*#__PURE__*/ z.string().uuid().optional(),
		supplier_ref: /*#__PURE__*/ z.string(),
		received_on: /*#__PURE__*/ z.string(),
		billing: /*#__PURE__*/ z.enum(['unbilled', 'part_billed', 'billed', 'nothing_to_bill']),
		has_debit_note: /*#__PURE__*/ z.boolean(),
		notes: /*#__PURE__*/ z.string().optional(),
		lines: /*#__PURE__*/ z.array(PurchaseReceiptLine),
		bills: /*#__PURE__*/ z.array(PurchaseLinkedDoc),
		version: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		status: /*#__PURE__*/ z.enum(['pending', 'received', 'failed', 'cancelling', 'cancelled']),
		stalled: /*#__PURE__*/ z.boolean(),
		failure: /*#__PURE__*/ PurchaseReceiptFailure.optional(),
		cancellation: /*#__PURE__*/ PurchaseReceiptCancellation.optional()
	})
	.passthrough();
