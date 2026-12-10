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
		received_on: /*#__PURE__*/ z.string(),
		challan_ref: /*#__PURE__*/ z.string().max(100).optional(),
		challan_date: /*#__PURE__*/ z.string().optional(),
		nature_of_job_work: /*#__PURE__*/ z.string().max(200).optional(),
		lines: /*#__PURE__*/ z.array(PurchaseChallanReceiptLine).min(1),
		fg_description: /*#__PURE__*/ z.string().max(200).optional(),
		fg_qty: /*#__PURE__*/ z.number().int().gte(0).optional(),
		grn_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
