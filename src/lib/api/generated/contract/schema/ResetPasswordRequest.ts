/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ResetPasswordRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ResetPasswordRequest = /*#__PURE__*/ z
	.object({ token: z.string(), new_password: z.string().min(8) })
	.passthrough();
