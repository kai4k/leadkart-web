/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CustomerAccountRowDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CustomerAccountRowDto = /*#__PURE__*/ z
	.object({
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		outstanding_paise: z.number().int().gte(0),
		overdue_paise: z.number().int().gte(0),
		oldest_due_on: z.union([z.string(), z.null()]),
		terms_days: z.union([z.number(), z.null()]),
		effective_terms_days: z.number().int().gte(0).lte(365),
		limit_paise: z.union([z.number(), z.null()]),
		effective_limit_paise: z.number().int().gte(0),
		hold: z.enum(['auto', 'on', 'off']),
		hold_reason: z.string(),
		version: z.number().int().gte(0)
	})
	.passthrough();
