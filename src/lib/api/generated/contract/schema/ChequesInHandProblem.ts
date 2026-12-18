/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ChequesInHandProblem` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ChequeInHandDto } from './ChequeInHandDto';
import { ErrorResponse } from './ErrorResponse';

export const ChequesInHandProblem = /*#__PURE__*/ ErrorResponse.and(
	/*#__PURE__*/ z
		.object({ cheques: /*#__PURE__*/ z.array(ChequeInHandDto).min(1) })
		.partial()
		.passthrough()
);
