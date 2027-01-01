/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `GrantedOverrideDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const GrantedOverrideDto = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string(),
		expires_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
