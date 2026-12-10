/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DismissInboxRowRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DismissInboxRowRequest = /*#__PURE__*/ z.object({
	version: /*#__PURE__*/ z.number().int().gte(0),
	reason: /*#__PURE__*/ z.string().min(1).max(300)
});
