/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CorrectProductRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CorrectProductRequest = /*#__PURE__*/ z
	.object({
		reason: /*#__PURE__*/ z.string().min(1).max(500),
		hsn_code: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]).optional(),
		pack_size: /*#__PURE__*/ z.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()]).optional(),
		dosage_form: /*#__PURE__*/ z
			.union([/*#__PURE__*/ z.string(), /*#__PURE__*/ z.null()])
			.optional()
	})
	.passthrough();
