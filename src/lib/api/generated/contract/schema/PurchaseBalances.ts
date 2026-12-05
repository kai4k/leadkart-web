/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBalances` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseBalances = /*#__PURE__*/ z
	.object({
		items: z.array(
			z
				.object({
					job_worker_id: z.string().uuid(),
					job_worker_name: z.string(),
					material_id: z.string().uuid(),
					description: z.string(),
					uqc: z.string(),
					qty_sent: z.number().int(),
					qty_returned: z.number().int(),
					qty_consumed: z.number().int(),
					balance: z.number().int(),
					oldest_challan_date: z.string().optional()
				})
				.passthrough()
		)
	})
	.passthrough();
