/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkProductsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkProductsRequest = /*#__PURE__*/ z.object({
	product_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()).min(1).max(200)
});
