/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SalesTargetProduct` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SalesTargetProduct = /*#__PURE__*/ z
	.object({
		product_id: z.string().uuid(),
		name: z.string().optional(),
		target_qty: z.number().int(),
		sold_qty: z.number().int()
	})
	.passthrough();
