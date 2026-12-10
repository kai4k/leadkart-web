/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyChoiceRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CompanyChoiceRequest = /*#__PURE__*/ z
	.object({
		company_choice_token: /*#__PURE__*/ z.string(),
		membership_id: /*#__PURE__*/ z.string().uuid(),
		device_label: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
