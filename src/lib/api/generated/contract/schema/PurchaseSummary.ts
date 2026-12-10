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
		orders_awaiting: /*#__PURE__*/ z.number().int(),
		orders_late: /*#__PURE__*/ z.number().int(),
		orders_due_today: /*#__PURE__*/ z.number().int(),
		receipts_to_bill: /*#__PURE__*/ z.number().int(),
		bills_held: /*#__PURE__*/ z.number().int(),
		materials_below_reorder: /*#__PURE__*/ z.number().int(),
		ageing: PurchaseAgeing,
		awaiting: /*#__PURE__*/ z.array(PurchaseOrderRow),
		due: /*#__PURE__*/ z.array(PurchasePayableRow)
	})
	.partial()
	.passthrough();
