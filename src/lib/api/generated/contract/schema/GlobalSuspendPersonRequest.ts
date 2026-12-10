/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `GlobalSuspendPersonRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const GlobalSuspendPersonRequest = /*#__PURE__*/ z
	.object({ reason: /*#__PURE__*/ z.string().min(1) })
	.passthrough();
