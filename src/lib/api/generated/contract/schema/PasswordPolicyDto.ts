/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PasswordPolicyDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PasswordPolicyDto = /*#__PURE__*/ z
	.object({
		min_length: z.number().int().gte(8).lte(128),
		require_uppercase: z.boolean(),
		require_lowercase: z.boolean(),
		require_digit: z.boolean(),
		require_symbol: z.boolean(),
		max_failed_attempts: z.number().int().gte(3).lte(50),
		lockout_minutes: z.number().int().gte(0).lte(1440)
	})
	.passthrough();
