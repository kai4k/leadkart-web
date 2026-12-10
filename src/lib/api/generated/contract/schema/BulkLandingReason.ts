/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkLandingReason` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkLandingReason = /*#__PURE__*/ z
	.object({
		code: /*#__PURE__*/ z.string(),
		field: /*#__PURE__*/ z.string().optional(),
		ref: /*#__PURE__*/ z
			.object({ kind: /*#__PURE__*/ z.string(), source_key: /*#__PURE__*/ z.string() })
			.passthrough()
			.optional(),
		record_id: /*#__PURE__*/ z.string().uuid().optional()
	})
	.passthrough();
