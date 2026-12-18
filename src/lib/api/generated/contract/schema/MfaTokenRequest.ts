/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MfaTokenRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MfaTokenRequest = /*#__PURE__*/ z
	.object({ mfa_token: /*#__PURE__*/ z.string() })
	.passthrough();
