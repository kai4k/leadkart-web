/**
 * Gateway for the Tasks module (`/v1/tasks/work-items`), as far as the web uses it: a leaver's open tasks, their
 * handover, and a task's assignment trail. Components never call these: they go through `queries.ts`.
 */
import { api } from '#lib/api/client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	bulkReassignResponseSchema,
	handoverSummarySchema,
	listWorkItemsResponseSchema,
	workItemAssignmentsResponseSchema,
	type BulkReassignRequest,
	type BulkReassignResult,
	type TasksHandoverSummary,
	type WorkItem,
	type WorkItemAssignment
} from './schemas';

/**
 * One cursor page of the OPEN tasks held by `assigneeId` (Go's `assignee` filter, in the caller's scope; outside it
 * is 403). Go filters the finished ones (`open=true`: pending, in progress, overdue) before it pages, so a page is
 * never emptied by filtering here and `has_more` tells the truth: a terminal task cannot be handed over.
 */
export async function listOpenTasksOf(
	assigneeId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<WorkItem>> {
	return toPage(
		await api.get('/v1/tasks/work-items', listWorkItemsResponseSchema, {
			// TODO(go-contract: C-2): the `open` filter is drafted, not served yet
			query: { assignee: assigneeId, open: true, ...cursorQuery(params) },
			signal
		}),
		'items'
	);
}

export function handoverSummary(
	assigneeId: string,
	signal?: AbortSignal
): Promise<TasksHandoverSummary> {
	return api.get('/v1/tasks/work-items/handover-summary', handoverSummarySchema, {
		query: { assignee: assigneeId },
		signal
	});
}

/**
 * One call moves up to 500 named tasks, or one batch of "everything of member A" (`remaining` says how many are
 * left). The reassigner becomes each task's `assigned_by`. A target that fails ADR 0076 W5 is a 422
 * `assignee_not_eligible`; a task outside the caller's scope is skipped as `work_item_not_found`, a finished one as
 * `work_item_terminal`.
 */
export function bulkReassign(req: BulkReassignRequest): Promise<BulkReassignResult> {
	return api.postJson('/v1/tasks/work-items/bulk-reassign', req, bulkReassignResponseSchema);
}

/** One keyset page of who held a task, newest first. */
export async function listWorkItemAssignments(
	workItemId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<WorkItemAssignment>> {
	return toPage(
		await api.get(
			`/v1/tasks/work-items/${seg(workItemId)}/assignments`,
			workItemAssignmentsResponseSchema,
			{ query: cursorQuery(params), signal }
		),
		'items'
	);
}
