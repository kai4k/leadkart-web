/**
 * Gateway for the Tasks module (`/v1/tasks/work-items`): the list, one task and its moves, a leaver's open tasks and
 * their handover, and a task's assignment trail. Components never call these: they go through `queries.ts`.
 */
import { api } from '#lib/api/bff-client.ts';
import { cursorQuery, toPage, type CursorParams, type Page } from '#lib/api/pagination.ts';
import { seg } from '#lib/utils/path-segment.ts';
import {
	bulkReassignResponseSchema,
	createTaskResponseSchema,
	workItemSchema,
	workItemReviewsSchema,
	taskSeriesSchema,
	listTaskSeriesSchema,
	createTaskSeriesResponseSchema,
	type CreateTaskSeriesRequest,
	type TaskSeries,
	handoverSummarySchema,
	listWorkItemsResponseSchema,
	workItemAssignmentsResponseSchema,
	taskCountsResponseSchema,
	type TaskCounts,
	type TaskCountsParams,
	type BulkReassignRequest,
	type BulkReassignResult,
	type CreateTaskRequest,
	type ListTasksParams,
	type ReassignTaskRequest,
	type TasksHandoverSummary,
	type WorkItem,
	type WorkItemAssignment
} from './schemas';

/**
 * One cursor page of the OPEN tasks held by `assigneeId` (Go's `assignee` filter, in the caller's scope; outside it
 * is 403). Go filters the finished ones (`open=true`: pending, in progress, overdue) itself: a terminal task cannot
 * be handed over. A page may be short or empty with `has_more` true (§5bu): the list loads on.
 */
export async function listOpenTasksOf(
	assigneeId: string,
	params: CursorParams = {},
	signal?: AbortSignal
): Promise<Page<WorkItem>> {
	return toPage(
		await api.get('/v1/tasks/work-items', listWorkItemsResponseSchema, {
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

/** One keyset page of the tasks in the caller's scope; the answer says which sort it used. */
export async function listWorkItems(
	params: ListTasksParams = {},
	signal?: AbortSignal
): Promise<Page<WorkItem, { sort?: string }>> {
	const { cursor, page_size, ...filters } = params;
	const res = await api.get('/v1/tasks/work-items', listWorkItemsResponseSchema, {
		query: { ...filters, ...cursorQuery({ cursor, page_size }) },
		signal
	});
	return { ...toPage(res, 'items'), meta: { sort: res.sort } };
}

export function taskCounts(params: TaskCountsParams, signal?: AbortSignal): Promise<TaskCounts> {
	return api.get('/v1/tasks/work-items/dashboard', taskCountsResponseSchema, {
		query: params,
		signal
	});
}

export function getWorkItem(id: string, signal?: AbortSignal): Promise<WorkItem> {
	return api.get(`/v1/tasks/work-items/${seg(id)}`, workItemSchema, { signal });
}

const command = (commandId: string) => ({ headers: { 'X-Command-Id': commandId } });

export function createWorkItem(body: CreateTaskRequest, commandId: string) {
	return api.postJson('/v1/tasks/work-items', body, createTaskResponseSchema, command(commandId));
}

/** A transition answers the task as GET returns it (200), or 204 (`null`) when the caller may not read it. */
const transition = (path: string, body: unknown, commandId: string): Promise<WorkItem | null> =>
	api.postResource(path, body, workItemSchema, command(commandId));

/** `pending` -> `in_progress`. */
export const startWorkItem = (id: string, commandId: string) =>
	transition(`/v1/tasks/work-items/${seg(id)}/start`, {}, commandId);

/** Any open state -> `completed`. */
export const completeWorkItem = (id: string, commandId: string) =>
	transition(`/v1/tasks/work-items/${seg(id)}/complete`, {}, commandId);

/** Any open state -> `cancelled`, with the reason Go requires. */
export const cancelWorkItem = (id: string, reason: string, commandId: string) =>
	transition(`/v1/tasks/work-items/${seg(id)}/cancel`, { reason }, commandId);

/** An open task moves to another member (422 `assignee_not_eligible` outside what the caller may hand work to). */
export const reassignWorkItem = (id: string, body: ReassignTaskRequest, commandId: string) =>
	transition(`/v1/tasks/work-items/${seg(id)}/reassign`, body, commandId);

/** The holder sends work to its reviewer. */
export const submitWorkItem = (id: string, note: string, commandId: string) =>
	transition(`/v1/tasks/work-items/${seg(id)}/submit`, note ? { note } : {}, commandId);

export const approveWorkItem = (id: string, comment: string, commandId: string) =>
	transition(`/v1/tasks/work-items/${seg(id)}/approve`, comment ? { comment } : {}, commandId);

/** Back to the holder, with the comment Go requires. */
export const returnWorkItem = (id: string, comment: string, commandId: string) =>
	transition(`/v1/tasks/work-items/${seg(id)}/return`, { comment }, commandId);

export async function listWorkItemReviews(id: string, signal?: AbortSignal) {
	const res = await api.get(`/v1/tasks/work-items/${seg(id)}/reviews`, workItemReviewsSchema, {
		signal
	});
	return res.items;
}

export async function listTaskSeries(
	params: CursorParams & { active?: boolean } = {},
	signal?: AbortSignal
): Promise<Page<TaskSeries>> {
	const { cursor, page_size, active } = params;
	return toPage(
		await api.get('/v1/tasks/series', listTaskSeriesSchema, {
			query: { active, ...cursorQuery({ cursor, page_size }) },
			signal
		}),
		'items'
	);
}

export const getTaskSeries = (id: string, signal?: AbortSignal) =>
	api.get(`/v1/tasks/series/${seg(id)}`, taskSeriesSchema, { signal });

export const createTaskSeries = (body: CreateTaskSeriesRequest, commandId: string) =>
	api.postJson('/v1/tasks/series', body, createTaskSeriesResponseSchema, command(commandId));

export const setTaskSeriesActive = (id: string, active: boolean, commandId: string) =>
	api.postResource(
		active ? `/v1/tasks/series/${seg(id)}/resume` : `/v1/tasks/series/${seg(id)}/pause`,
		{},
		taskSeriesSchema,
		command(commandId)
	);
