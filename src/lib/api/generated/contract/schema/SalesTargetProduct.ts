/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SalesTargetProduct` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SalesTargetProduct = /*#__PURE__*/ z
	.object({
		product_id: /*#__PURE__*/ z.string().uuid(),
		name: /*#__PURE__*/ z.string().optional(),
		target_qty: /*#__PURE__*/ z.number().int(),
		sold_qty: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
