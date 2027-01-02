/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallanReceipt` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { PurchaseChallanReceiptLine } from './PurchaseChallanReceiptLine';

export const PurchaseChallanReceipt = /*#__PURE__*/ z
	.object({
		receipt_no: /*#__PURE__*/ z.number().int(),
		received_on: /*#__PURE__*/ z.string(),
		challan_ref: /*#__PURE__*/ z.string(),
		challan_date: /*#__PURE__*/ z.string(),
		nature_of_job_work: /*#__PURE__*/ z.string(),
		lines: /*#__PURE__*/ z.array(PurchaseChallanReceiptLine),
		fg_description: /*#__PURE__*/ z.string(),
		fg_qty: /*#__PURE__*/ z.number().int(),
		grn_id: /*#__PURE__*/ z.string().uuid().optional(),
		cancelled_at: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		cancel_reason: /*#__PURE__*/ z.string()
	})
	.passthrough();
