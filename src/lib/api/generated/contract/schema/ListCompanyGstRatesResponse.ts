/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListCompanyGstRatesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyGstRateDto } from './CompanyGstRateDto';

export const ListCompanyGstRatesResponse = /*#__PURE__*/ z
	.object({ policy_version: z.number().int(), items: z.array(CompanyGstRateDto) })
	.passthrough();
