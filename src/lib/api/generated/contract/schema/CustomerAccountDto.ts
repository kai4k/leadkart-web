/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CustomerAccountDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CustomerAccountDto = /*#__PURE__*/ z
	.object({
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		terms_days: z.number().int().gte(0).lte(365).nullable(),
		effective_terms_days: z.number().int(),
		limit_paise: z.number().int().gte(0).nullable(),
		effective_limit_paise: z.number().int(),
		default_terms_days: z.number().int(),
		default_limit_paise: z.number().int(),
		hold: z.enum(['auto', 'on', 'off']),
		hold_reason: z.string(),
		version: z.number().int(),
		exposure_paise: z.number().int(),
		overdue_paise: z.number().int(),
		oldest_due_on: z.string().nullable(),
		state: z.enum(['ok', 'over_limit', 'overdue', 'on_hold'])
	})
	.passthrough();
