/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TasksHandoverSummaryResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TasksHandoverSummaryResponse = /*#__PURE__*/ z
	.object({
		assignee_membership_id: /*#__PURE__*/ z.string().uuid(),
		open: /*#__PURE__*/ z.number().int(),
		open_by_state: /*#__PURE__*/ z
			.object({
				pending: /*#__PURE__*/ z.number().int(),
				in_progress: /*#__PURE__*/ z.number().int(),
				overdue: /*#__PURE__*/ z.number().int()
			})
			.passthrough()
	})
	.passthrough();
