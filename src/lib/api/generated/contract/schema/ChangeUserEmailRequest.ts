/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChangeUserEmailRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ChangeUserEmailRequest = /*#__PURE__*/ z
	.object({ email: /*#__PURE__*/ z.string().max(254).email() })
	.passthrough();
