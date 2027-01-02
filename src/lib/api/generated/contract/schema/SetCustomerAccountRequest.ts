/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetCustomerAccountRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const SetCustomerAccountRequest = /*#__PURE__*/ z
	.object({
		terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365).nullish(),
		limit_paise: /*#__PURE__*/ z.number().int().gte(0).nullish(),
		hold: /*#__PURE__*/ z.enum(['auto', 'on', 'off']),
		hold_reason: /*#__PURE__*/ z.string().max(300).optional(),
		reason: /*#__PURE__*/ z.string().min(1).max(300),
		expected_version: /*#__PURE__*/ z.number().int(),
		price_tier: /*#__PURE__*/ z.enum(['ptr', 'pts']).optional()
	})
	.passthrough();
