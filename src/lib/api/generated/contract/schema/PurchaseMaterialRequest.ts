/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PurchaseMaterialRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PurchaseMaterialRequest = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string().max(200),
		unit: /*#__PURE__*/ z.string().max(20),
		hsn: /*#__PURE__*/ z.string().max(8),
		gst_rate_bps: /*#__PURE__*/ z.union([
			/*#__PURE__*/ z.literal(0),
			/*#__PURE__*/ z.literal(500),
			/*#__PURE__*/ z.literal(1800),
			/*#__PURE__*/ z.literal(4000)
		]),
		reorder_level: /*#__PURE__*/ z.number().int().gte(0)
	})
	.partial()
	.passthrough();
