/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CorrectBatchRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CorrectBatchRequest = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string().min(1).max(500),
		batch_number: /*#__PURE__*/ z
			.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()])
			.optional(),
		expiry: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]).optional(),
		manufacture_date: /*#__PURE__*/ z
			.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()])
			.optional(),
		mrp_paise: /*#__PURE__*/ z.union([/*#__PURE__*/ z.number(), /*#__PURE__*/ z.null()]).optional(),
		manufacturer_name: /*#__PURE__*/ z
			.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()])
			.optional(),
		manufacturing_licence_number: /*#__PURE__*/ z
			.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()])
			.optional()
	})
	.passthrough();
