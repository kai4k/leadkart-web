/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LogVerificationCallResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LogVerificationCallResponse = /*#__PURE__*/ z
	.object({ call_id: /*#__PURE__*/ z.string().uuid() })
	.passthrough();
