/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkImportRowResult` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkImportRowResult = /*#__PURE__*/ z
	.object({
		index: /*#__PURE__*/ z.number().int().gte(0),
		ok: /*#__PURE__*/ z.boolean(),
		id: /*#__PURE__*/ z.string().uuid().optional(),
		errors: /*#__PURE__*/ z
			.record(/*#__PURE__*/ z.string(), /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()))
			.optional(),
		warnings: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional()
	})
	.passthrough();
