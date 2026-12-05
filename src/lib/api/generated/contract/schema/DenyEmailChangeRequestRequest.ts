/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `DenyEmailChangeRequestRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const DenyEmailChangeRequestRequest = /*#__PURE__*/ z
	.object({ decision_reason: z.string().min(1).max(500) })
	.passthrough();
