/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `UpdatePriceListRequest` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const UpdatePriceListRequest = /*#__PURE__*/ z
	.object({
		name: /*#__PURE__*/ z.string().optional(),
		valid_from: /*#__PURE__*/ z.string().optional(),
		valid_to: /*#__PURE__*/ z.string().optional(),
		expected_version: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
