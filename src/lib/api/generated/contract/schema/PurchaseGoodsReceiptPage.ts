/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseGoodsReceiptPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseGoodsReceiptPage = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					id: z.string().uuid(),
					number: z.string(),
					supplier_id: z.string().uuid(),
					supplier_name: z.string(),
					purchase_order_id: z.string().uuid().optional(),
					supplier_ref: z.string(),
					received_on: z.string(),
					billing: z.enum(['unbilled', 'part_billed', 'billed', 'nothing_to_bill']),
					created_at: z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
