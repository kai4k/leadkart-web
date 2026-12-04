/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallanReceiptRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseChallanReceiptLine } from './PurchaseChallanReceiptLine';

export const PurchaseChallanReceiptRequest = /*#__PURE__*/ z
	.object({
		received_on: z.string(),
		challan_ref: z.string().max(100).optional(),
		challan_date: z.string().optional(),
		nature_of_job_work: z.string().max(200).optional(),
		lines: z.array(PurchaseChallanReceiptLine).min(1),
		fg_description: z.string().max(200).optional(),
		fg_qty: z.number().int().gte(0).optional(),
		grn_id: z.string().uuid().optional()
	})
	.passthrough();
