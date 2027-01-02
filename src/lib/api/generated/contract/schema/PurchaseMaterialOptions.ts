/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMaterialOptions` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PurchaseMaterialOptions = /*#__PURE__*/ z
	.object({
		truncated: /*#__PURE__*/ z.boolean(),
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					id: /*#__PURE__*/ z.string().uuid(),
					name: /*#__PURE__*/ z.string(),
					unit: /*#__PURE__*/ z.string(),
					hsn: /*#__PURE__*/ z.string().optional(),
					gst_rate_bps: /*#__PURE__*/ z.number().int(),
					quantity_on_hand: /*#__PURE__*/ z.number().int(),
					is_active: /*#__PURE__*/ z.boolean()
				})
				.passthrough()
		)
	})
	.passthrough();
