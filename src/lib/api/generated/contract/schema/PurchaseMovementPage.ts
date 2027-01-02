/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMovementPage` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseMovementPage = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					kind: /*#__PURE__*/ z.enum([
						'receipt',
						'job_work_out',
						'job_work_in',
						'adjustment',
						'job_work_out_undone',
						'job_work_in_undone'
					]),
					quantity: /*#__PURE__*/ z.number().int(),
					on_hand_after: /*#__PURE__*/ z.number().int(),
					reference: /*#__PURE__*/ z.string(),
					occurred_at: /*#__PURE__*/ z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
