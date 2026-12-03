/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `dispatch` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const CreateConsignmentNoteRequest = /*#__PURE__*/ z
	.object({
		order_id: z.string().uuid(),
		carrier_name: z.string().min(1).max(200),
		box_count: z.number().int().gte(1),
		weight_grams: z.number().int().gte(1),
		expected_delivery_at: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
export const CreateConsignmentNoteResponse = /*#__PURE__*/ z
	.object({ consignment_note_id: z.string().uuid(), already_existed: z.boolean() })
	.passthrough();
export const ConsignmentNoteDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		order_id: z.string().uuid(),
		order_number_display: z.string(),
		customer_name: z.string(),
		status: z.enum(['pending', 'dispatched', 'in_transit', 'delivered', 'failed']),
		carrier_name: z.string(),
		docket_number: z.string().optional(),
		box_count: z.number().int().gte(1),
		weight_grams: z.number().int().gte(1),
		expected_delivery_at: z.string().datetime({ offset: true }).optional(),
		dispatched_at: z.string().datetime({ offset: true }).optional(),
		in_transit_at: z.string().datetime({ offset: true }).optional(),
		delivered_at: z.string().datetime({ offset: true }).optional(),
		failed_at: z.string().datetime({ offset: true }).optional(),
		failure_reason: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		created_by_membership_id: z.string().uuid()
	})
	.passthrough();
export const ListConsignmentNotesResponse = /*#__PURE__*/ z
	.object({
		items: z.array(ConsignmentNoteDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const MarkDispatchedRequest = /*#__PURE__*/ z
	.object({ docket_number: z.string().min(1) })
	.passthrough();
export const MarkFailedRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1) })
	.passthrough();

export { ErrorResponse };
