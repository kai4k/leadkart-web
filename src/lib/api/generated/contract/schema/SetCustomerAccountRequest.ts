/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetCustomerAccountRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SetCustomerAccountRequest = /*#__PURE__*/ z
	.object({
		terms_days: z.number().int().gte(0).lte(365).nullish(),
		limit_paise: z.number().int().gte(0).nullish(),
		hold: z.enum(['auto', 'on', 'off']),
		hold_reason: z.string().max(300).optional(),
		reason: z.string().min(1).max(300),
		expected_version: z.number().int()
	})
	.passthrough();
