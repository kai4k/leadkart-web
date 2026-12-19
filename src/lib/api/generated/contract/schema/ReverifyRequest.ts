/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReverifyRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReverifyRequest = /*#__PURE__*/ z.object({
	consent_given: /*#__PURE__*/ z.boolean(),
	notes: /*#__PURE__*/ z.string().optional()
});
