/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CompanyChoiceRequiredProblem` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './ErrorResponse';

export const CompanyChoiceRequiredProblem = /*#__PURE__*/ ErrorResponse.and(
	/*#__PURE__*/ z.object({}).passthrough()
);
