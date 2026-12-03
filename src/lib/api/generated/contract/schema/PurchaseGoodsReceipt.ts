/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseGoodsReceipt` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseLinkedDoc } from './PurchaseLinkedDoc';
import { PurchaseReceiptLine } from './PurchaseReceiptLine';

export const PurchaseGoodsReceipt = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		number: z.string(),
		supplier_id: z.string().uuid(),
		supplier_name: z.string(),
		purchase_order_id: z.string().uuid().optional(),
		supplier_ref: z.string(),
		received_on: z.string(),
		billing: z.enum(['unbilled', 'part_billed', 'billed', 'nothing_to_bill']),
		notes: z.string().optional(),
		lines: z.array(PurchaseReceiptLine),
		bills: z.array(PurchaseLinkedDoc),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true })
	})
	.passthrough();
