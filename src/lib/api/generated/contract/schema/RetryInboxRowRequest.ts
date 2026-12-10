/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RetryInboxRowRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RetryInboxRowRequest = /*#__PURE__*/ z.object({
	version: /*#__PURE__*/ z.number().int().gte(0),
	payload: /*#__PURE__*/ z.object({}).partial().passthrough().optional()
});
