/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PasswordRulesDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PasswordRulesDto = /*#__PURE__*/ z
	.object({
		min_length: z.number().int().gte(8).lte(128),
		max_length: z.number().int(),
		requires_uppercase: z.boolean(),
		requires_lowercase: z.boolean(),
		requires_digit: z.boolean(),
		requires_symbol: z.boolean()
	})
	.passthrough();
