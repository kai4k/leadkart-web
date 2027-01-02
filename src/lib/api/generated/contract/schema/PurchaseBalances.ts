/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseBalances` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseBalances = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					job_worker_id: /*#__PURE__*/ z.string().uuid(),
					job_worker_name: /*#__PURE__*/ z.string(),
					material_id: /*#__PURE__*/ z.string().uuid(),
					description: /*#__PURE__*/ z.string(),
					uqc: /*#__PURE__*/ z.string(),
					qty_sent: /*#__PURE__*/ z.number().int(),
					qty_returned: /*#__PURE__*/ z.number().int(),
					qty_consumed: /*#__PURE__*/ z.number().int(),
					qty_lost: /*#__PURE__*/ z.number().int(),
					balance: /*#__PURE__*/ z.number().int(),
					oldest_challan_date: /*#__PURE__*/ z.string().optional()
				})
				.passthrough()
		)
	})
	.passthrough();
