/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMaterial` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseMaterial = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		name: z.string(),
		unit: z.string(),
		hsn: z.string().optional(),
		gst_rate_bps: z.number().int(),
		reorder_level: z.number().int(),
		quantity_on_hand: z.number().int(),
		is_active: z.boolean(),
		version: z.number().int(),
		created_at: z.string().datetime({ offset: true }),
		updated_at: z.string().datetime({ offset: true })
	})
	.passthrough();
