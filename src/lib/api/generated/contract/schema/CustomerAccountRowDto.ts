/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CustomerAccountRowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CustomerAccountRowDto = /*#__PURE__*/ z
	.object({
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		outstanding_paise: /*#__PURE__*/ z.number().int(),
		credit_to_apply_paise: /*#__PURE__*/ z.number().int().gte(0),
		overdue_paise: /*#__PURE__*/ z.number().int().gte(0),
		oldest_due_on: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]),
		terms_days: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
		effective_terms_days: /*#__PURE__*/ z.number().int().gte(0).lte(365),
		limit_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]),
		effective_limit_paise: /*#__PURE__*/ z.number().int().gte(0),
		hold: /*#__PURE__*/ z.enum(['auto', 'on', 'off']),
		hold_reason: /*#__PURE__*/ z.string(),
		version: /*#__PURE__*/ z.number().int().gte(0)
	})
	.passthrough();
