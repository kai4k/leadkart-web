/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMaterialPage` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseMaterialPage = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					name: /*#__PURE__*/ z.string(),
					unit: /*#__PURE__*/ z.string(),
					hsn: /*#__PURE__*/ z.string().optional(),
					gst_rate_bps: /*#__PURE__*/ z.number().int(),
					reorder_level: /*#__PURE__*/ z.number().int(),
					quantity_on_hand: /*#__PURE__*/ z.number().int(),
					is_active: /*#__PURE__*/ z.boolean(),
					created_at: /*#__PURE__*/ z.string().datetime({ offset: true })
				})
				.passthrough()
		),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
