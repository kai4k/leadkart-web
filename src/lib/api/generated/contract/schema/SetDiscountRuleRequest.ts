/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetDiscountRuleRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const SetDiscountRuleRequest = /*#__PURE__*/ z.object({
	per_share_bps: /*#__PURE__*/ z.number().int().gte(0).lte(5000),
	cap_bps: /*#__PURE__*/ z.number().int().gte(0).lte(5000),
	reason: /*#__PURE__*/ z.string().min(1).max(500)
});
