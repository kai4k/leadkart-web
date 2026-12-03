/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ApprovalDto` schema of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';

export const ApprovalDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		kind: z.enum(['discount', 'write_off']),
		state: z.enum(['pending', 'approved', 'rejected', 'withdrawn', 'superseded']),
		ref: z.string(),
		quotation_id: z.string().uuid().optional(),
		revision_number: z.number().int().optional(),
		order_id: z.string().uuid().optional(),
		invoice_id: z.string().uuid().optional(),
		customer_lead_id: z.string().uuid(),
		customer_name: z.string(),
		value: z.number().int(),
		limit: z.number().int(),
		requester_membership_id: z.string().uuid(),
		requester_name: z.string(),
		reason: z.string(),
		decided_by_membership_id: z.string().uuid().optional(),
		decided_by_name: z.string().optional(),
		decided_at: z.string().datetime({ offset: true }).optional(),
		decision_reason: z.string().optional(),
		write_off_id: z.string().uuid().optional(),
		created_at: z.string().datetime({ offset: true }),
		can_decide: z.boolean(),
		can_withdraw: z.boolean()
	})
	.passthrough();
