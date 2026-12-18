/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyChoiceDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyOptionDto } from './CompanyOptionDto';

export const CompanyChoiceDto = /*#__PURE__*/ z
	.object({
		company_choice_token: /*#__PURE__*/ z.string(),
		expires_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		companies: /*#__PURE__*/ z.array(CompanyOptionDto)
	})
	.passthrough();
