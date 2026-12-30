/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintSlipLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintSlipLine = /*#__PURE__*/ z
	.object({
		no: /*#__PURE__*/ z.number().int(),
		description: /*#__PURE__*/ z.string(),
		unit: /*#__PURE__*/ z.string(),
		batches: /*#__PURE__*/ z
			.array(
				/*#__PURE__*/ z
					.object({
						number: /*#__PURE__*/ z.string(),
						expiry_month: /*#__PURE__*/ z.string(),
						quantity: /*#__PURE__*/ z.number().int()
					})
					.passthrough()
			)
			.optional(),
		quantity: /*#__PURE__*/ z.number().int(),
		free_quantity: /*#__PURE__*/ z.number().int().optional()
	})
	.passthrough();
