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
		items: z.array(ProductDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional(),
		status_counts: StatusCounts.optional()
	})
	.passthrough();
