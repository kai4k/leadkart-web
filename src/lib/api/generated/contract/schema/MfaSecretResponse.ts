/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MfaSecretResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MfaSecretResponse = /*#__PURE__*/ z
	.object({ secret: /*#__PURE__*/ z.string(), otpauth_uri: /*#__PURE__*/ z.string() })
	.passthrough();
