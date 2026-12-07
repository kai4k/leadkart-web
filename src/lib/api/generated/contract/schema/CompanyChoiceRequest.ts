/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyChoiceRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CompanyChoiceRequest = /*#__PURE__*/ z
	.object({
		company_choice_token: z.string(),
		membership_id: z.string().uuid(),
		device_label: z.string().optional()
	})
	.passthrough();
