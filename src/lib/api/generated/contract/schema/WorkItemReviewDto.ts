/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `WorkItemReviewDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const WorkItemReviewDto = /*#__PURE__*/ z
	.object({
		decision: /*#__PURE__*/ z.enum(['submitted', 'approved', 'returned']),
		by_membership_id: /*#__PURE__*/ z.string().uuid(),
		comment: /*#__PURE__*/ z.string().optional(),
		at: /*#__PURE__*/ z.string().datetime({ offset: true })
	})
	.passthrough();
