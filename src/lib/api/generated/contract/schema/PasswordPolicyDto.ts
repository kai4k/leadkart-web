/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PasswordPolicyDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PasswordPolicyDto = /*#__PURE__*/ z
	.object({
		min_length: /*#__PURE__*/ z.number().int().gte(8).lte(128),
		require_uppercase: /*#__PURE__*/ z.boolean(),
		require_lowercase: /*#__PURE__*/ z.boolean(),
		require_digit: /*#__PURE__*/ z.boolean(),
		require_symbol: /*#__PURE__*/ z.boolean(),
		max_failed_attempts: /*#__PURE__*/ z.number().int().gte(3).lte(50),
		lockout_minutes: /*#__PURE__*/ z.number().int().gte(0).lte(1440)
	})
	.passthrough();
