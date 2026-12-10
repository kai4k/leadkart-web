/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallan` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { PurchaseChallanLine } from './PurchaseChallanLine';
import { PurchaseChallanReceipt } from './PurchaseChallanReceipt';

export const PurchaseChallan = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		number: /*#__PURE__*/ z.string(),
		job_worker_id: /*#__PURE__*/ z.string().uuid(),
		job_worker_name: /*#__PURE__*/ z.string(),
		challan_date: /*#__PURE__*/ z.string(),
		return_due_on: /*#__PURE__*/ z.string(),
		purpose: /*#__PURE__*/ z.string().optional(),
		state: /*#__PURE__*/ z.enum(['open', 'closed']),
		lines: /*#__PURE__*/ z.array(PurchaseChallanLine),
		receipts: /*#__PURE__*/ z.array(PurchaseChallanReceipt),
		total_value_paise: /*#__PURE__*/ z.number().int(),
		version: /*#__PURE__*/ z.number().int(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
