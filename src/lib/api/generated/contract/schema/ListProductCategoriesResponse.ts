/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListProductCategoriesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ProductCategoryDto } from './ProductCategoryDto';

export const ListProductCategoriesResponse = /*#__PURE__*/ z
	.object({ has_more: /*#__PURE__*/ z.boolean(), items: /*#__PURE__*/ z.array(ProductCategoryDto) })
	.passthrough();
