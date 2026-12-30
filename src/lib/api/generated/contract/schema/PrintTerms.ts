/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintTerms` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintTerms = /*#__PURE__*/ z
	.object({
		lines: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional(),
		declaration: /*#__PURE__*/ z.string(),
		jurisdiction: /*#__PURE__*/ z.string()
	})
	.passthrough();
