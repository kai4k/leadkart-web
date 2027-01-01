/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ImpersonationContextDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ImpersonationContextDto = /*#__PURE__*/ z
	.object({
		session_id: /*#__PURE__*/ z.string().uuid(),
		tenant_display_name: /*#__PURE__*/ z.string()
	})
	.passthrough();
