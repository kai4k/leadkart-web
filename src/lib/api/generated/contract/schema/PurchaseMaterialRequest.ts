/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMaterialRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseMaterialRequest = /*#__PURE__*/ z
	.object({
		name: z.string().max(200),
		unit: z.string().max(20),
		hsn: z.string().max(8),
		gst_rate_bps: z.union([z.literal(0), z.literal(500), z.literal(1800), z.literal(4000)]),
		reorder_level: z.number().int().gte(0)
	})
	.partial()
	.passthrough();
