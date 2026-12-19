/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkProductsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkProductsResponse = /*#__PURE__*/ z
	.object({
		changed: /*#__PURE__*/ z.number().int(),
		skipped: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
					product_id: /*#__PURE__*/ z.string().uuid(),
					code: /*#__PURE__*/ z.enum(['product_not_found', 'unchanged', 'internal_error'])
				})
				.passthrough()
		)
	})
	.passthrough();
