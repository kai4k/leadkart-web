/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyGstRateChangedDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { CompanyGstRateDto } from './CompanyGstRateDto';

export const CompanyGstRateChangedDto = /*#__PURE__*/ CompanyGstRateDto.and(
	/*#__PURE__*/ z.object({ policy_version: /*#__PURE__*/ z.number().int() }).passthrough()
);
