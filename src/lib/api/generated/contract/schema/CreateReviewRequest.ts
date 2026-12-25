/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `CreateReviewRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const CreateReviewRequest = /*#__PURE__*/ z
	.object({
		member: /*#__PURE__*/ z.string().uuid(),
		month: /*#__PURE__*/ z.string(),
		rating: /*#__PURE__*/ z.number().int().nullish(),
		strengths: /*#__PURE__*/ z.string().optional(),
		improvements: /*#__PURE__*/ z.string().optional(),
		goals: /*#__PURE__*/ z.string().optional(),
		manager_note: /*#__PURE__*/ z.string().optional()
	})
	.passthrough();
