/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `BulkAssignLeadsRequest` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const BulkAssignLeadsRequest = /*#__PURE__*/ z
	.object({
		to_assignee_membership_id: z.string().uuid(),
		reason: z.string().max(1000),
		lead_ids: z.array(z.string().uuid()).max(500).optional(),
		from_assignee_membership_id: z.string().uuid().optional(),
		from_batch_id: z.string().uuid().optional(),
		stages: z
			.array(z.enum(['new', 'contacted', 'interested', 'negotiation', 'converted', 'lost']))
			.optional()
	})
	.passthrough();
