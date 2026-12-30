/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `PrintMeta` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const PrintMeta = /*#__PURE__*/ z
	.object({
		kind: /*#__PURE__*/ z.string(),
		number: /*#__PURE__*/ z.string(),
		title: /*#__PURE__*/ z.string(),
		date: /*#__PURE__*/ z.string(),
		copy_labels: /*#__PURE__*/ z.array(/*#__PURE__*/ z.string()).optional()
	})
	.passthrough();
