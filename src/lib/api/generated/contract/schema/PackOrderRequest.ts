/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PackOrderRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PackOrderRequest = /*#__PURE__*/ z
	.object({
		carrier_name: /*#__PURE__*/ z.string().min(1),
		box_count: /*#__PURE__*/ z.number().int().gte(1),
		weight_grams: /*#__PURE__*/ z.number().int().gte(1),
		expected_delivery_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
