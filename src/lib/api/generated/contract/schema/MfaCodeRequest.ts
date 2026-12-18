/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MfaCodeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { MfaCode } from './MfaCode';

export const MfaCodeRequest = /*#__PURE__*/ z
	.object({ mfa_token: /*#__PURE__*/ z.string(), code: MfaCode })
	.passthrough();
