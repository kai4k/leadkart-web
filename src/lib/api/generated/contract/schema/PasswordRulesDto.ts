/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PasswordRulesDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PasswordRulesDto = /*#__PURE__*/ z
	.object({
		min_length: /*#__PURE__*/ z.number().int().gte(8).lte(128),
		max_length: /*#__PURE__*/ z.number().int(),
		requires_uppercase: /*#__PURE__*/ z.boolean(),
		requires_lowercase: /*#__PURE__*/ z.boolean(),
		requires_digit: /*#__PURE__*/ z.boolean(),
		requires_symbol: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
