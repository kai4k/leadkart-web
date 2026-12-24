/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListCompanyGstRatesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyGstRateDto } from './CompanyGstRateDto';

export const ListCompanyGstRatesResponse = /*#__PURE__*/ z
	.object({
		has_more: /*#__PURE__*/ z.boolean(),
		policy_version: /*#__PURE__*/ z.number().int(),
		items: /*#__PURE__*/ z.array(CompanyGstRateDto)
	})
	.passthrough();
