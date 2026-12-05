/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `TasksHandoverSummaryResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const TasksHandoverSummaryResponse = /*#__PURE__*/ z
	.object({
		assignee_membership_id: z.string().uuid(),
		open: z.number().int(),
		open_by_state: z
			.object({
				pending: z.number().int(),
				in_progress: z.number().int(),
				overdue: z.number().int()
			})
			.passthrough()
	})
	.passthrough();
