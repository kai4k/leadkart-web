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
	OPEN_STATES,
	workItemAssignmentsResponseSchema,
	type BulkReassignRequest,
	type BulkReassignResult,
	type TasksHandoverSummary,
	type WorkItem,
	type WorkItemAssignment
} from './schemas';

const isOpen = (t: WorkItem): boolean => (OPEN_STATES as readonly string[]).includes(t.state);

/**
 * One cursor page of the tasks held by `assigneeId` (Go's `assignee` filter, in the caller's scope; outside it is
 * 403), without the finished ones: Go lists any state, and a terminal task cannot be handed over.
 */
export async function listOpenTasksOf(
	assigneeId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<WorkItem>> {
	const page: Page<WorkItem> = toPage(
		await api.get('/v1/tasks/work-items', listWorkItemsResponseSchema, {
			query: { assignee: assigneeId, ...cursorQuery(params) },
			signal
		}),
		'items'
	);
	return { ...page, items: page.items.filter(isOpen) };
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
