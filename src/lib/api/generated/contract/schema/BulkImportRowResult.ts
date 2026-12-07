/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportRowResult` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportRowResult = /*#__PURE__*/ z
	.object({
		index: z.number().int().gte(0),
		ok: z.boolean(),
		id: z.string().uuid().optional(),
		errors: z.record(z.string(), z.array(z.string())).optional(),
		warnings: z.array(z.string()).optional()
	})
	.passthrough();
