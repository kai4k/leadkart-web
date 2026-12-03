/**
 * AUTO-GENERATED — do not edit by hand. Regenerate with `npm run openapi:codegen`.
 *
 * The schemas of the `tasks` operations of leadkart-go/api/openapi.yaml.
 * Split from openapi-zod.ts by scripts/split-contract.mjs.
 */
import { z } from 'zod';
import { ErrorResponse } from './common';

export const CreateWorkItemRequest = /*#__PURE__*/ z
	.object({
		type: z.enum(['manual', 'callback_reminder', 'reorder_reminder', 'follow_up', 'custom']),
		priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
		title: z.string().min(1).max(200),
		description: z.string().optional(),
		assigned_to_membership_id: z.string().uuid(),
		batch_id: z.string().uuid().optional(),
		due_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const CreateWorkItemResponse = /*#__PURE__*/ z
	.object({ work_item_id: z.string().uuid() })
	.passthrough();
export const WorkItemDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		tenant_id: z.string().uuid(),
		type: z.enum(['manual', 'callback_reminder', 'reorder_reminder', 'follow_up', 'custom']),
		priority: z.enum(['low', 'medium', 'high', 'urgent']),
		state: z.enum(['pending', 'in_progress', 'completed', 'overdue', 'cancelled']),
		title: z.string(),
		description: z.string().optional(),
		assigned_to_membership_id: z.string().uuid(),
		assigned_by_membership_id: z.string().uuid(),
		due_at: z.string().datetime({ offset: true }),
		completed_at: z.string().datetime({ offset: true }).optional(),
		cancelled_at: z.string().datetime({ offset: true }).optional(),
		cancellation_reason: z.string().optional(),
		batch_id: z.string().uuid().optional(),
		lead_id: z.string().uuid().optional(),
		source_module: z.string().optional(),
		source_entity_type: z.string().optional(),
		source_entity_id: z.string().optional(),
		created_at: z.string().datetime({ offset: true }),
		created_by_membership_id: z.string().uuid()
	})
	.passthrough();
export const ListWorkItemsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(WorkItemDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const DashboardResponse = /*#__PURE__*/ z
	.object({
		today: z.number().int().gte(0),
		upcoming: z.number().int().gte(0),
		overdue: z.number().int().gte(0),
		completed_today: z.number().int().gte(0),
		total_pending: z.number().int().gte(0)
	})
	.passthrough();
export const TasksHandoverSummaryResponse = /*#__PURE__*/ z
	.object({
		assignee_membership_id: z.string().uuid(),
		open: z.number().int(),
		open_by_state: z
			.object({
				pending: z.number().int(),
				in_progress: z.number().int(),
				overdue: z.number().int()
			})
			.passthrough()
	})
	.passthrough();
export const BulkReassignWorkItemsRequest = /*#__PURE__*/ z
	.object({
		to_assignee_membership_id: z.string().uuid(),
		reason: z.string().max(1000),
		work_item_ids: z.array(z.string().uuid()).max(500).optional(),
		from_assignee_membership_id: z.string().uuid().optional()
	})
	.passthrough();
export const BulkReassignWorkItemsResponse = /*#__PURE__*/ z
	.object({
		batch_id: z.string().uuid(),
		assigned: z.number().int(),
		skipped: z.array(
			z
				.object({
					work_item_id: z.string().uuid(),
					code: z.enum(['work_item_not_found', 'work_item_terminal', 'work_item_moved'])
				})
				.passthrough()
		),
		remaining: z.number().int()
	})
	.passthrough();
export const WorkItemAssignmentDto = /*#__PURE__*/ z
	.object({
		id: z.string().uuid(),
		work_item_id: z.string().uuid(),
		previous_assignee_membership_id: z.string().uuid().optional(),
		assignee_membership_id: z.string().uuid(),
		assigned_by_membership_id: z.string().uuid().optional(),
		by_support: z.boolean().optional(),
		reason: z.string().optional(),
		batch_id: z.string().uuid().optional(),
		assigned_at: z.string().datetime({ offset: true })
	})
	.passthrough();
export const ListWorkItemAssignmentsResponse = /*#__PURE__*/ z
	.object({
		items: z.array(WorkItemAssignmentDto),
		has_more: z.boolean(),
		next_cursor: z.string().optional()
	})
	.passthrough();
export const CancelWorkItemRequest = /*#__PURE__*/ z
	.object({ reason: z.string().min(1).max(1000) })
	.passthrough();
export const ReassignWorkItemRequest = /*#__PURE__*/ z
	.object({ new_assignee_membership_id: z.string().uuid(), reason: z.string().optional() })
	.passthrough();

export { ErrorResponse };
