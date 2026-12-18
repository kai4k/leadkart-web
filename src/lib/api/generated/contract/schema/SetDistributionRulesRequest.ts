/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `SetDistributionRulesRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DistributionRuleDto } from './DistributionRuleDto';

export const SetDistributionRulesRequest = /*#__PURE__*/ z
	.object({
		rules: /*#__PURE__*/ z.array(DistributionRuleDto).max(20),
		cap_open_leads: /*#__PURE__*/ z.number().int().gte(1).nullish(),
		fallback_membership_id: /*#__PURE__*/ z.string().uuid().nullish(),
		first_call_hours: /*#__PURE__*/ z.number().int().gte(1).lte(720).nullish(),
		reason: /*#__PURE__*/ z.string().max(500)
	})
	.passthrough();
