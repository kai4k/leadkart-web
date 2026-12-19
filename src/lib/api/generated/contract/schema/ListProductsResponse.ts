/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListProductsResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ProductDto } from './ProductDto';
import { StatusCounts } from './StatusCounts';

export const ListProductsResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(ProductDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string().optional(),
		sort: /*#__PURE__*/ z.string(),
		status_counts: /*#__PURE__*/ StatusCounts.optional()
	})
	.passthrough();
