/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LoginResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LoginResponse = /*#__PURE__*/ z
	.object({
		access_token: z.string(),
		refresh_token: z.string(),
		access_token_expires_at: z.string().datetime({ offset: true }),
		token_type: z.literal('Bearer'),
		must_change_password: z.boolean()
	})
	.passthrough();
