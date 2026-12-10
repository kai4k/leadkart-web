/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkLandingReason` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkLandingReason = /*#__PURE__*/ z
	.object({
		code: z.string(),
		field: z.string().optional(),
		ref: z.object({ kind: z.string(), source_key: z.string() }).passthrough().optional(),
		record_id: z.string().uuid().optional()
	})
	.passthrough();
