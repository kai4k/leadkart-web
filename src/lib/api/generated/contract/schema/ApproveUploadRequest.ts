/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ApproveUploadRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ApproveUploadRequest = /*#__PURE__*/ z.object({
	tier: /*#__PURE__*/ z.string(),
	sale_limit: /*#__PURE__*/ z.number().int().gte(1).lte(50).optional(),
	price_override_paisa: /*#__PURE__*/ z.number().int().gte(0).lte(10000000).optional(),
	reason: /*#__PURE__*/ z.string()
});
