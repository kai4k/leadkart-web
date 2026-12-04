/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReturnChequeRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReturnChequeRequest = /*#__PURE__*/ z
	.object({ on: z.string().optional(), reason: z.string().min(1).max(300) })
	.passthrough();
