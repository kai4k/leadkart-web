/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RetryHeldRowRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const RetryHeldRowRequest = /*#__PURE__*/ z.object({
	row_id: /*#__PURE__*/ z.string().uuid(),
	version: /*#__PURE__*/ z.number().int()
});
