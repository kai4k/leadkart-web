/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RefreshRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const RefreshRequest = /*#__PURE__*/ z
	.object({ refresh_token: /*#__PURE__*/ z.string() })
	.passthrough();
