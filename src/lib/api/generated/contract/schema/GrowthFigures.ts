/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `GrowthFigures` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const GrowthFigures = /*#__PURE__*/ z
	.object({
		sales_paise: /*#__PURE__*/ z.number().int(),
		credited_paise: /*#__PURE__*/ z.number().int(),
		collected_paise: /*#__PURE__*/ z.number().int(),
		refunded_paise: /*#__PURE__*/ z.number().int(),
		customers_new: /*#__PURE__*/ z.number().int(),
		customers_active: /*#__PURE__*/ z.number().int(),
		customers_lapsed: /*#__PURE__*/ z.number().int(),
		leads_new: /*#__PURE__*/ z.number().int(),
		leads_converted: /*#__PURE__*/ z.number().int(),
		conversion_bps: /*#__PURE__*/ z.number().int(),
		purchased_leads: /*#__PURE__*/ z.number().int(),
		purchased_converted: /*#__PURE__*/ z.number().int(),
		team_size: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
