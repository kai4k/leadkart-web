/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintLicence` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintLicence = /*#__PURE__*/ z
	.object({
		forms: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		number: /*#__PURE__*/ z.string(),
		valid_to: /*#__PURE__*/ z.string()
	})
	.passthrough();
