/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintBatch` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const PrintBatch = /*#__PURE__*/ z
	.object({
		number: /*#__PURE__*/ z.string(),
		manufacturer: /*#__PURE__*/ z.string(),
		expiry_month: /*#__PURE__*/ z.string(),
		manufactured_on: /*#__PURE__*/ z.string(),
		mrp_paise: /*#__PURE__*/ z.number().int(),
		quantity: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
