/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ProductCategoryDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ProductCategoryDto = /*#__PURE__*/ z
	.object({ category: /*#__PURE__*/ z.string().min(1).max(64) })
	.passthrough();
