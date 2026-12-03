/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `notifications` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const NotificationDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		category: z.enum([
			'lead_assigned',
			'lead_converted',
			'order_confirmed',
			'order_delivered',
			'work_item_assigned',
			'work_item_overdue',
			'stock_expiring',
			'stock_below_reorder',
			'reminder',
			'member_handover',
			'target_set',
			'approval_requested',
			'approval_decided',
			'invoice_due_soon',
			'invoice_overdue',
			'cheque_bounced',
			'purchase_order_overdue',
			'purchase_bill_due'
		]),
		title: z.string(),
		body: z.string().optional(),
		state: z.enum(['unread', 'read', 'dismissed']),
		source_module: z.string().optional(),
		source_entity_type: z.string().optional(),
		source_entity_id: z.string().optional(),
		deep_link: z.string().optional(),
		target: z
			.object({
				kind: z.enum([
					'lead',
					'leads',
					'lead_batch',
					'lead_handover',
					'work_item',
					'tasks',
					'order',
					'invoice',
					'cheque',
					'approval_request',
					'targets',
					'batch',
					'product',
					'purchase_order',
					'purchase_bill',
					'team',
					'permission_requests'
				]),
				id: z.string().uuid().optional()
			})
			.passthrough()
			.optional(),
		created_at: z.string().datetime({ offset: true }),
		read_at: z.string().datetime({ offset: true }).optional(),
		dismissed_at: z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
export const ListNotificationsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(NotificationDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const UnreadCountResponse = /*#__PURE__*/ z
	.object({ unread_count: z.number().int() })
	.passthrough();
export const MarkAllReadResponse = /*#__PURE__*/ z
	.object({ marked_read: z.number().int() })
	.passthrough();

export { ErrorResponse };
