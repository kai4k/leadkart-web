/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DistributionRulesDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { DistributionRuleDto } from './DistributionRuleDto';

export const DistributionRulesDto = /*#__PURE__*/ z
	.object({
		rules: /*#__PURE__*/ z.array(DistributionRuleDto),
		cap_open_leads: /*#__PURE__*/ z.number().int().nullable(),
		fallback_membership_id: /*#__PURE__*/ z.string().uuid().nullable(),
		first_call_hours: /*#__PURE__*/ z.number().int().nullable(),
		updated_at: /*#__PURE__*/ z.string().datetime({ offset: true }).nullable(),
		updated_by_membership_id: /*#__PURE__*/ z.string().uuid().nullable(),
		version: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
