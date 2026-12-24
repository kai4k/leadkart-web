/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListLeadHistoryResponse` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { LeadHistoryEventDto } from './LeadHistoryEventDto';

export const ListLeadHistoryResponse = /*#__PURE__*/ z
	.object({
		events: /*#__PURE__*/ z.array(LeadHistoryEventDto),
		has_more: /*#__PURE__*/ z.boolean(),
		next_cursor: /*#__PURE__*/ z.string()
	})
	.passthrough();
