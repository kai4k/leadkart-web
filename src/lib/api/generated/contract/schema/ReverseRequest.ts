/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReverseRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ReverseRequest = /*#__PURE__*/ z
	.object({ reason: /*#__PURE__*/ z.string().min(1).max(500) })
	.passthrough();
