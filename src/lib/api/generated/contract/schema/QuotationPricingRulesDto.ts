/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `QuotationPricingRulesDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const QuotationPricingRulesDto = /*#__PURE__*/ z
	.object({
		limit_bps: /*#__PURE__*/ z.number().int(),
		discount_enabled: /*#__PURE__*/ z.boolean(),
		cap_bps: /*#__PURE__*/ z.number().int(),
		rate_override_allowed: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
