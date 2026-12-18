/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `MfaResetRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const MfaResetRequest = /*#__PURE__*/ z
	.object({ reason: /*#__PURE__*/ z.string().min(10).max(500) })
	.passthrough();
