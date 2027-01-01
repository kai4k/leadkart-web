/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ApprovalDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ApprovalDto = /*#__PURE__*/ z
	.object({
		version: /*#__PURE__*/ z.number().int(),
		id: /*#__PURE__*/ z.string().uuid(),
		kind: /*#__PURE__*/ z.enum(['discount', 'write_off']),
		state: /*#__PURE__*/ z.enum(['pending', 'approved', 'rejected', 'withdrawn', 'superseded']),
		ref: /*#__PURE__*/ z.string(),
		quotation_id: /*#__PURE__*/ z.string().uuid().optional(),
		revision_number: /*#__PURE__*/ z.number().int().optional(),
		order_id: /*#__PURE__*/ z.string().uuid().optional(),
		invoice_id: /*#__PURE__*/ z.string().uuid().optional(),
		customer_lead_id: /*#__PURE__*/ z.string().uuid(),
		customer_name: /*#__PURE__*/ z.string(),
		value: /*#__PURE__*/ z.number().int(),
		limit: /*#__PURE__*/ z.number().int(),
		requester_membership_id: /*#__PURE__*/ z.string().uuid(),
		requester_name: /*#__PURE__*/ z.string(),
		reason: /*#__PURE__*/ z.string(),
		decided_by_membership_id: /*#__PURE__*/ z.string().uuid().optional(),
		decided_by_name: /*#__PURE__*/ z.string().optional(),
		decided_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		decision_reason: /*#__PURE__*/ z.string().optional(),
		write_off_id: /*#__PURE__*/ z.string().uuid().optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		can_decide: /*#__PURE__*/ z.boolean(),
		can_withdraw: /*#__PURE__*/ z.boolean()
	})
	.passthrough();
