/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `RecoveryCodesResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const RecoveryCodesResponse = /*#__PURE__*/ z
	.object({ recovery_codes: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).min(10).max(10) })
	.passthrough();
