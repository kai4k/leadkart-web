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
		id: z.string().uuid(),
		number: z.string(),
		job_worker_id: z.string().uuid(),
		job_worker_name: z.string(),
		challan_date: z.string(),
		return_due_on: z.string(),
		purpose: z.string().optional(),
		state: z.enum(['open', 'closed']),
		lines: z.array(PurchaseChallanLine),
		receipts: z.array(PurchaseChallanReceipt),
		total_value_paise: z.number().int(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
