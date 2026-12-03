/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseItc04` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseItc04 = /*#__PURE__*/ z
	.object({
		from: z.string(),
		to: z.string(),
		sent: z.array(
			z
				.object({
					challan_no: z.string(),
					challan_date: z.string(),
					job_worker_gstin: z.string(),
					job_worker_state_code: z.string(),
					job_worker: z.string(),
					line_no: z.number().int(),
					description: z.string(),
					hsn: z.string().optional(),
					uqc: z.string(),
					qty: z.number().int(),
					value_paise: z.number().int(),
					gst_rate_bps: z.number().int().optional(),
					goods_type: z.enum(['inputs', 'capital_goods']).optional(),
					igst_rate_bps: z.number().int().optional(),
					cgst_rate_bps: z.number().int().optional(),
					sgst_rate_bps: z.number().int().optional(),
					cess_rate_bps: z.number().int().optional()
				})
				.passthrough()
		),
		received: z.array(
			z
				.object({
					challan_no: z.string(),
					challan_date: z.string(),
					job_worker_gstin: z.string(),
					job_worker_state_code: z.string(),
					job_worker: z.string(),
					receipt_no: z.number().int(),
					received_on: z.string(),
					receipt_ref: z.string(),
					job_worker_challan_date: z.string().optional(),
					nature_of_job_work: z.string().optional(),
					line_no: z.number().int(),
					description: z.string(),
					hsn: z.string().optional(),
					uqc: z.string(),
					qty_returned: z.number().int(),
					qty_consumed: z.number().int(),
					qty_lost: z.number().int().optional()
				})
				.passthrough()
		)
	})
	.passthrough();
