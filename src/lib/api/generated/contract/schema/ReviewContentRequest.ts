/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ReviewContentRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ReviewContentRequest = /*#__PURE__*/ z
	.object({
		rating: /*#__PURE__*/ z.number().int().nullable(),
		strengths: /*#__PURE__*/ z.string(),
		improvements: /*#__PURE__*/ z.string(),
		goals: /*#__PURE__*/ z.string(),
		manager_note: /*#__PURE__*/ z.string()
	})
	.partial()
	.passthrough();
