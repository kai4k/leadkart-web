/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkRetryRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkRetryRequest = /*#__PURE__*/ z.object({
	row_id: /*#__PURE__*/ z.string().uuid(),
	version: /*#__PURE__*/ z.number().int().gte(0)
});
