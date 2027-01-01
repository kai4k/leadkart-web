/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The `ListNotificationPreferencesResponse` schema of leadkart-go/api/openapi.yaml.
 * Written by scripts/openapi/generate-zod.mjs.
 */
import { z } from 'zod';

export const ListNotificationPreferencesResponse = /*#__PURE__*/ z
	.object({
		items: /*#__PURE__*/ z.array(
			/*#__PURE__*/ z
				.object({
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
					muted: /*#__PURE__*/ z.boolean(),
					mutable: /*#__PURE__*/ z.boolean()
				})
				.passthrough()
		)
	})
	.passthrough();
