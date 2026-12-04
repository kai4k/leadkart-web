/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseSummary` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseAgeing } from './PurchaseAgeing';
import { PurchaseOrderRow } from './PurchaseOrderRow';
import { PurchasePayableRow } from './PurchasePayableRow';

export const PurchaseSummary = /*#__PURE__*/ z
	.object({
		orders_awaiting: z.number().int(),
		orders_late: z.number().int(),
		orders_due_today: z.number().int(),
		receipts_to_bill: z.number().int(),
		bills_held: z.number().int(),
		materials_below_reorder: z.number().int(),
		ageing: PurchaseAgeing,
		awaiting: z.array(PurchaseOrderRow),
		due: z.array(PurchasePayableRow)
	})
	.partial()
	.passthrough();
