/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChangePasswordRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ChangePasswordRequest = /*#__PURE__*/ z
	.object({
		current_password: /*#__PURE__*/ z.string(),
		new_password: /*#__PURE__*/ z.string().min(8)
	})
	.passthrough();
