/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintJobWorkLine` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintJobWorkLine = /*#__PURE__*/ z
	.object({
		description: /*#__PURE__*/ z.string(),
		hsn: /*#__PURE__*/ z.string(),
		uqc: /*#__PURE__*/ z.string(),
		quantity: /*#__PURE__*/ z.number().int(),
		value_paise: /*#__PURE__*/ z.number().int(),
		gst_rate_bps: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
