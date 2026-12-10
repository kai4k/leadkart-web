/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PlatformResetPasswordRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PlatformResetPasswordRequest = /*#__PURE__*/ z
	.object({ membership_ids: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string().uuid()) })
	.partial()
	.passthrough();
