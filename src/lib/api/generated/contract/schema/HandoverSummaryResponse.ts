/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `HandoverSummaryResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const HandoverSummaryResponse = /*#__PURE__*/ z
	.object({
		assignee_membership_id: /*#__PURE__*/ z.string().uuid(),
		leads_by_stage: /*#__PURE__*/ z.record(
			/*#__PURE__*/ z.string(),
			/*#__PURE__*/ z.number().int()
		),
		pending_reminders: /*#__PURE__*/ z.number().int()
	})
	.passthrough();
