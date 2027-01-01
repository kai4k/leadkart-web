/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequeDayRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ChequeDayRequest = /*#__PURE__*/ z
	.object({ on: /*#__PURE__*/ z.string() })
	.partial()
	.passthrough();
