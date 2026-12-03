/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallanReceipt` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseChallanReceiptLine } from './PurchaseChallanReceiptLine';

export const PurchaseChallanReceipt = /*#__PURE__*/ z
	.object({
		receipt_no: z.number().int(),
		received_on: z.string(),
		challan_ref: z.string(),
		challan_date: z.string(),
		nature_of_job_work: z.string(),
		lines: z.array(PurchaseChallanReceiptLine),
		fg_description: z.string(),
		fg_qty: z.number().int(),
		grn_id: z.string().uuid().optional()
	})
	.passthrough();
