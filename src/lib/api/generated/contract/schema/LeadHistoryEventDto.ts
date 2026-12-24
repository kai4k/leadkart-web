/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `LeadHistoryEventDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const LeadHistoryEventDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		action: /*#__PURE__*/ z.string(),
		actor_membership_id: /*#__PURE__*/ z.string(),
		actor_name: /*#__PURE__*/ z.string(),
		changed_by_support: /*#__PURE__*/ z.boolean(),
		correlation_id: /*#__PURE__*/ z.string(),
		occurred_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		duration_ms: /*#__PURE__*/ z.number().int(),
		succeeded: /*#__PURE__*/ z.boolean(),
		payload: /*#__PURE__*/ z.object({}).partial().passthrough()
	})
	.passthrough();
