/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseItc04` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseItc04 = /*#__PURE__*/ z
	.object({
		from: /*#__PURE__*/ z.string(),
		to: /*#__PURE__*/ z.string(),
		sent: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					challan_no: /*#__PURE__*/ z.string(),
					challan_date: /*#__PURE__*/ z.string(),
					job_worker_gstin: /*#__PURE__*/ z.string(),
					job_worker_state_code: /*#__PURE__*/ z.string(),
					job_worker: /*#__PURE__*/ z.string(),
					line_no: /*#__PURE__*/ z.number().int(),
					description: /*#__PURE__*/ z.string(),
					hsn: /*#__PURE__*/ z.string().optional(),
					uqc: /*#__PURE__*/ z.string(),
					qty: /*#__PURE__*/ z.number().int(),
					value_paise: /*#__PURE__*/ z.number().int(),
					gst_rate_bps: /*#__PURE__*/ z.number().int().optional(),
					goods_type: /*#__PURE__*/ z.enum(['inputs', 'capital_goods']).optional(),
					igst_rate_bps: /*#__PURE__*/ z.number().int().optional(),
					cgst_rate_bps: /*#__PURE__*/ z.number().int().optional(),
					sgst_rate_bps: /*#__PURE__*/ z.number().int().optional(),
					cess_rate_bps: /*#__PURE__*/ z.number().int().optional()
				})
				.passthrough()
		),
		received: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					challan_no: /*#__PURE__*/ z.string(),
					challan_date: /*#__PURE__*/ z.string(),
					job_worker_gstin: /*#__PURE__*/ z.string(),
					job_worker_state_code: /*#__PURE__*/ z.string(),
					job_worker: /*#__PURE__*/ z.string(),
					receipt_no: /*#__PURE__*/ z.number().int(),
					received_on: /*#__PURE__*/ z.string(),
					receipt_ref: /*#__PURE__*/ z.string(),
					job_worker_challan_date: /*#__PURE__*/ z.string().optional(),
					nature_of_job_work: /*#__PURE__*/ z.string().optional(),
					line_no: /*#__PURE__*/ z.number().int(),
					description: /*#__PURE__*/ z.string(),
					hsn: /*#__PURE__*/ z.string().optional(),
					uqc: /*#__PURE__*/ z.string(),
					qty_returned: /*#__PURE__*/ z.number().int(),
					qty_consumed: /*#__PURE__*/ z.number().int(),
					qty_lost: /*#__PURE__*/ z.number().int().optional()
				})
				.passthrough()
		)
	})
	.passthrough();
