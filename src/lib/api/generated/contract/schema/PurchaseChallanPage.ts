/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseChallanPage` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseChallanPage = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					number: /*#__PURE__*/ z.string(),
					job_worker_id: /*#__PURE__*/ z.string().uuid(),
					job_worker_name: /*#__PURE__*/ z.string(),
					challan_date: /*#__PURE__*/ z.string(),
					state: /*#__PURE__*/ z.enum(['open', 'closed', 'cancelled']),
					value_paise: /*#__PURE__*/ z.number().int(),
					created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
