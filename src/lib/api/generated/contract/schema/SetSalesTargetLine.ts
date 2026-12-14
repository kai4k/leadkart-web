/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetSalesTargetLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SetSalesTargetLine = /*#__PURE__*/ z
	.object({
		product_id: /*#__PURE__*/ z.string().uuid(),
		quantity: /*#__PURE__*/ z.number().int().gte(1)
	})
	.passthrough();
