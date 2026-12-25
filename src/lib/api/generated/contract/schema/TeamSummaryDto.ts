/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TeamSummaryDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TeamSummaryDto = /*#__PURE__*/ z
	.object({
		working: /*#__PURE__*/ z.number().int(),
		not_started: /*#__PURE__*/ z.number().int(),
		on_leave: /*#__PURE__*/ z.number().int(),
		late: /*#__PURE__*/ z.number().int(),
		absent: /*#__PURE__*/ z.number().int(),
		reports_to_review: /*#__PURE__*/ z.number().int(),
		leave_to_decide: /*#__PURE__*/ z.number().int(),
		corrections_to_decide: /*#__PURE__*/ z.number().int(),
		tasks_to_review: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
