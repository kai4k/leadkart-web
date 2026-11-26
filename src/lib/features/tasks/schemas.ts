/**
 * Tasks (work items) as Go sends them: the generated contract, unchanged. A task knows its lead (`lead_id`) when it
 * was made from one; `assigned_by_membership_id` is whoever last reassigned it (ADR 0076 G4e).
 */
import type { z } from 'zod';
import {
	type BulkReassignWorkItemsRequest,
	BulkReassignWorkItemsResponse,
	ListWorkItemAssignmentsResponse,
	ListWorkItemsResponse,
	TasksHandoverSummaryResponse,
	type WorkItemAssignmentDto,
	WorkItemDto
} from '#lib/api/generated/index.ts';

export const workItemSchema = WorkItemDto;
export type WorkItem = z.output<typeof workItemSchema>;
export const listWorkItemsResponseSchema = ListWorkItemsResponse;

/** A task still to be done: terminal ones (completed, cancelled) are never handed over. */
export const OPEN_STATES = ['pending', 'in_progress', 'overdue'] as const;
export type OpenState = (typeof OPEN_STATES)[number];

/**
 * `POST /v1/tasks/work-items/bulk-reassign`: either named tasks (`work_item_ids`, up to 500) or "everything of member
 * A" (`from_assignee_membership_id`), to member B with a reason. Go refuses both (`invalid_selection`); the type makes
 * the caller choose one.
 */
type BulkBody = z.input<typeof BulkReassignWorkItemsRequest>;
export type BulkReassignRequest = Pick<BulkBody, 'to_assignee_membership_id' | 'reason'> &
	(
		| { work_item_ids: string[]; from_assignee_membership_id?: undefined }
		| { work_item_ids?: undefined; from_assignee_membership_id: string }
	);

/** `{ batch_id, assigned, skipped: [{ work_item_id, code }], remaining }`. */
export const bulkReassignResponseSchema = BulkReassignWorkItemsResponse;
export type BulkReassignResult = Pick<
	z.output<typeof bulkReassignResponseSchema>,
	'batch_id' | 'assigned' | 'skipped' | 'remaining'
>;

/** `GET /v1/tasks/work-items/handover-summary?assignee=`: `{ assignee_membership_id, open, open_by_state }`. */
export const handoverSummarySchema = TasksHandoverSummaryResponse;
export type TasksHandoverSummary = z.output<typeof handoverSummarySchema>;

export const workItemAssignmentsResponseSchema = ListWorkItemAssignmentsResponse;
export type WorkItemAssignment = z.output<typeof WorkItemAssignmentDto>;
