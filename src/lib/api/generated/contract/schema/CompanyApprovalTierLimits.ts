/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyApprovalTierLimits` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CompanyApprovalTierLimits = /*#__PURE__*/ z
	.object({
		default: z.number().int().gte(0),
		team_lead: z.number().int().gte(0),
		manager: z.number().int().gte(0),
		senior_manager: z.number().int().gte(0)
	})
	.passthrough();
