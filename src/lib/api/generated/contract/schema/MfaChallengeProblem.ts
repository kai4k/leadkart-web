/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MfaChallengeProblem` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './ErrorResponse';

export const MfaChallengeProblem = /*#__PURE__*/ ErrorResponse.and(
	/*#__PURE__*/ z.object({}).passthrough()
);
