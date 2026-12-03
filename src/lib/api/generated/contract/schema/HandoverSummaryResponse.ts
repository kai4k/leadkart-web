/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HandoverSummaryResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HandoverSummaryResponse = /*#__PURE__*/ z
	.object({
		assignee_membership_id: z.string().uuid(),
		leads_by_stage: z.record(z.string(), z.number().int()),
		pending_reminders: z.number().int()
	})
	.passthrough();
