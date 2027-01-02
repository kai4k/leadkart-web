/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `NotificationDto` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const NotificationDto = /*#__PURE__*/ z
	.object({
		id: /*#__PURE__*/ z.string().uuid(),
		category: /*#__PURE__*/ z.enum([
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
			'purchase_bill_due',
			'email_change',
			'members_added',
			'member_signed_in_elsewhere',
			'account_security',
			'marketplace_allowance',
			'purchase_job_work_return_due',
			'export',
			'leave_request',
			'leave_decided',
			'attendance_correction',
			'attendance_correction_decided',
			'daily_report_due',
			'daily_report_returned',
			'performance_review_shared',
			'work_item_review',
			'work_item_returned',
			'work_item_due_soon',
			'licence_expiry',
			'payment_received',
			'import_done',
			'new_lead'
		]),
		title: /*#__PURE__*/ z.string(),
		body: /*#__PURE__*/ z.string().optional(),
		state: /*#__PURE__*/ z.enum(['unread', 'read', 'dismissed']),
		source_module: /*#__PURE__*/ z.string().optional(),
		source_entity_type: /*#__PURE__*/ z.string().optional(),
		source_entity_id: /*#__PURE__*/ z.string().optional(),
		deep_link: /*#__PURE__*/ z.string().optional(),
		target: /*#__PURE__*/ z
			.object({
				kind: /*#__PURE__*/ z.enum([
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
					'permission_requests',
					'account',
					'email_change_request',
					'staff_email_change_request',
					'team_member',
					'opening_receivable',
					'opening_payable',
					'marketplace',
					'job_work_challan',
					'export',
					'leave_request',
					'attendance_correction',
					'daily_report',
					'performance_review',
					'my_day',
					'receipt',
					'import',
					'company_licences',
					'marketplace_lead'
				]),
				id: /*#__PURE__*/ z.string().uuid().optional()
			})
			.passthrough()
			.optional(),
		created_at: /*#__PURE__*/ z.string().datetime({ offset: true }),
		read_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional(),
		dismissed_at: /*#__PURE__*/ z.string().datetime({ offset: true }).optional()
	})
	.passthrough();
