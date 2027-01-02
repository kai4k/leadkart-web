/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CustomerAccountDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const CustomerAccountDto = /*#__PURE__*/ z
	.object({
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365).nullable(),
		effective_terms_days: /*#__PURE__*/ z.number().int(),
		limit_paise: /*#__PURE__*/ z.number().int().gte(0).nullable(),
		effective_limit_paise: /*#__PURE__*/ z.number().int(),
		default_terms_days: /*#__PURE__*/ z.number().int(),
		default_limit_paise: /*#__PURE__*/ z.number().int(),
		hold: /*#__PURE__*/ z.enum(['auto', 'on', 'off']),
		hold_reason: /*#__PURE__*/ z.string(),
		version: /*#__PURE__*/ z.number().int(),
		exposure_paise: /*#__PURE__*/ z.number().int(),
		credit_to_apply_paise: /*#__PURE__*/ z.number().int().gte(0),
		overdue_paise: /*#__PURE__*/ z.number().int(),
		oldest_due_on: /*#__PURE__*/ z.string().nullable(),
		state: /*#__PURE__*/ z.enum(['ok', 'over_limit', 'overdue', 'on_hold']),
		price_tier: /*#__PURE__*/ z.enum(['ptr', 'pts']).optional()
	})
	.passthrough();
