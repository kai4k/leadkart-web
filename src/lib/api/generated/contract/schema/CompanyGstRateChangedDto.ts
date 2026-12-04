/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyGstRateChangedDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyGstRateDto } from './CompanyGstRateDto';

export const CompanyGstRateChangedDto = /*#__PURE__*/ CompanyGstRateDto.and(
	z.object({ policy_version: z.number().int() }).passthrough()
);
