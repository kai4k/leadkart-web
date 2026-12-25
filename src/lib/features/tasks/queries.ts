/**
 * TanStack Query hooks for a leaver's tasks. The answer of a bulk reassign is `{ assigned, skipped, remaining }`,
 * not a task, so every task read is re-read afterwards (rule 11 has nothing to write into). Every task move also moves
 * a lead's reminders and trails, so the trail of a task is under the same root.
 */
import { createQuery } from '@tanstack/svelte-query';
import { invalidateIfMoved, transferNamed } from '#lib/api/bulk-transfer.ts';
import type { HandoverVars } from '#lib/components/data/handover-config.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import { reassignAllTasks } from './service';
import type {
	BulkReassignResult,
	CreateTaskRequest,
	CreateTaskSeriesRequest,
	ListTasksParams,
	ReassignTaskRequest,
	TaskCountsParams,
	WorkItem
} from './schemas';

const taskKeys = {
	all: queryRoots.tasks,
	lists: () => [...taskKeys.all, 'list'] as const,
	list: (params: ListTasksParams) => [...taskKeys.lists(), params] as const,
	detail: (id: string) => [...taskKeys.all, 'detail', id] as const,
	of: (assignee: string) => [...taskKeys.all, 'of', assignee] as const,
	summary: (assignee: string) => [...taskKeys.all, 'summary', assignee] as const,
	assignments: (taskId: string) => [...taskKeys.all, 'assignments', taskId] as const,
	counts: () => [...taskKeys.all, 'counts'] as const,
	reviews: (taskId: string) => [...taskKeys.all, 'reviews', taskId] as const,
	seriesLists: () => [...taskKeys.all, 'series'] as const,
	seriesList: (active: boolean | undefined) => [...taskKeys.seriesLists(), { active }] as const,
	seriesDetail: (id: string) => [...taskKeys.all, 'series-detail', id] as const
};

/** Every page of the open tasks held by `getAssignee()` (read reactively), loaded as the list scrolls. */
export function openTasksList(getAssignee: () => string): InfiniteList<WorkItem> {
	return createInfiniteList<WorkItem>({
		read: () => ({
			queryKey: taskKeys.of(getAssignee()),
			queryFn: ({ cursor, signal }) => api.listOpenTasksOf(getAssignee(), { cursor }, signal)
		}),
		enabled: () => Boolean(getAssignee())
	});
}

export function tasksSummaryQuery(getAssignee: () => string) {
	return createQuery(() => {
		const id = getAssignee();
		return {
			queryKey: taskKeys.summary(id),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.handoverSummary(id, signal),
			enabled: Boolean(id)
		};
	});
}

/** One task's trail, loaded as the list scrolls. */
export function taskAssignmentsList(getTaskId: () => string) {
	return createInfiniteList({
		read: () => ({
			queryKey: taskKeys.assignments(getTaskId()),
			queryFn: ({ cursor, signal }) => api.listWorkItemAssignments(getTaskId(), { cursor }, signal)
		}),
		enabled: () => Boolean(getTaskId())
	});
}

/** Reassign a leaver's tasks (named, or everything of `from`): `inlineErrors` (the dialog renders a 422 itself). */
export function reassignTasksMutation() {
	return createResourceMutation({
		fn: (vars: HandoverVars): Promise<BulkReassignResult> =>
			vars.ids
				? transferNamed(
						(ids) =>
							api.bulkReassign({
								to_assignee_membership_id: vars.to,
								reason: vars.reason,
								work_item_ids: ids
							}),
						vars.ids
					)
				: reassignAllTasks({
						from_assignee_membership_id: vars.from,
						to_assignee_membership_id: vars.to,
						reason: vars.reason
					}),
		invalidate: () => [taskKeys.all],
		// batches that ran before an error stay moved: re-read what is on screen
		invalidateOnError: invalidateIfMoved([taskKeys.all]),
		successToast: '',
		inlineErrors: true
	});
}

/** Every page of the tasks the params name, loaded as the list scrolls; `getParams` is read reactively. */
export function tasksList(
	getParams: () => ListTasksParams = () => ({})
): InfiniteList<WorkItem, { sort?: string }> {
	return createInfiniteList<WorkItem, { sort?: string }>({
		read: () => {
			const params = getParams();
			return {
				queryKey: taskKeys.list(params),
				queryFn: ({ cursor, signal }) => api.listWorkItems({ ...params, cursor }, signal)
			};
		}
	});
}

export function taskCountsQuery(getParams: () => TaskCountsParams) {
	return createQuery(() => {
		const params = getParams();
		return {
			queryKey: [...taskKeys.counts(), params],
			queryFn: ({ signal }: { signal: AbortSignal }) => api.taskCounts(params, signal)
		};
	});
}

export function taskQuery(getId: () => string) {
	return createQuery(() => {
		const id = getId();
		return {
			queryKey: taskKeys.detail(id),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.getWorkItem(id, signal),
			enabled: Boolean(id)
		};
	});
}

/** A new task joins the lists and the counts; its own detail is read when it is opened. */
export function createTaskMutation() {
	return createResourceMutation({
		fn: ({ commandId, ...body }: CreateTaskRequest & { commandId: string }) =>
			api.createWorkItem(body, commandId),
		invalidate: () => [taskKeys.all],
		successToast: 'Task added',
		inlineErrors: true
	});
}

/**
 * What a move of one task changes besides its detail (the answer, or a re-read after a 204): the lists, a member's
 * open tasks and counts, the trail, and its lead's reminders and history when it has, or may have, a lead.
 */
const taskMoved = (id: string, task: WorkItem | null) => [
	taskKeys.lists(),
	[...taskKeys.all, 'of'],
	[...taskKeys.all, 'summary'],
	taskKeys.counts(),
	taskKeys.assignments(id),
	taskKeys.reviews(id),
	...(task && !task.lead_id ? [] : [queryRoots.crmLeads])
];

interface MoveVars {
	id: string;
	commandId: string;
}

function taskMoveMutation<V extends MoveVars>(
	fn: (vars: V) => Promise<WorkItem | null>,
	successToast: string,
	inlineErrors = false
) {
	return createResourceMutation<V, WorkItem | null>({
		fn,
		writes: ({ id }, task) => [[taskKeys.detail(id), task]],
		invalidate: ({ id }, task) => taskMoved(id, task),
		// a refusal (409 work_item_terminal: someone else finished it) leaves the screen stale until it is read again
		invalidateOnError: ({ id }) => [taskKeys.detail(id), taskKeys.lists(), taskKeys.counts()],
		successToast,
		inlineErrors
	});
}

export const startTaskMutation = () =>
	taskMoveMutation(({ id, commandId }) => api.startWorkItem(id, commandId), 'Task started');

export const completeTaskMutation = () =>
	taskMoveMutation(({ id, commandId }) => api.completeWorkItem(id, commandId), 'Task done');

export const cancelTaskMutation = () =>
	taskMoveMutation(
		({ id, reason, commandId }: MoveVars & { reason: string }) =>
			api.cancelWorkItem(id, reason, commandId),
		'Task cancelled',
		true
	);

export const reassignTaskMutation = () =>
	taskMoveMutation(
		({ id, commandId, ...body }: MoveVars & ReassignTaskRequest) =>
			api.reassignWorkItem(id, body, commandId),
		'Task reassigned',
		true
	);

export const submitTaskMutation = () =>
	taskMoveMutation(
		({ id, reason, commandId }: MoveVars & { reason: string }) =>
			api.submitWorkItem(id, reason, commandId),
		'Sent for review',
		true
	);

export const approveTaskMutation = () =>
	taskMoveMutation(
		({ id, reason, commandId }: MoveVars & { reason: string }) =>
			api.approveWorkItem(id, reason, commandId),
		'Task approved',
		true
	);

export const returnTaskMutation = () =>
	taskMoveMutation(
		({ id, reason, commandId }: MoveVars & { reason: string }) =>
			api.returnWorkItem(id, reason, commandId),
		'Task returned',
		true
	);

export function taskReviewsQuery(getId: () => string) {
	return createQuery(() => {
		const id = getId();
		return {
			queryKey: taskKeys.reviews(id),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.listWorkItemReviews(id, signal),
			enabled: Boolean(id)
		};
	});
}

export function taskSeriesList(getActive: () => boolean | undefined) {
	return createInfiniteList({
		read: () => {
			const active = getActive();
			return {
				queryKey: taskKeys.seriesList(active),
				queryFn: ({ cursor, signal }) => api.listTaskSeries({ active, cursor }, signal)
			};
		}
	});
}

export function taskSeriesQuery(getId: () => string) {
	return createQuery(() => {
		const id = getId();
		return {
			queryKey: taskKeys.seriesDetail(id),
			queryFn: ({ signal }: { signal: AbortSignal }) => api.getTaskSeries(id, signal),
			enabled: Boolean(id)
		};
	});
}

export function createTaskSeriesMutation() {
	return createResourceMutation({
		fn: ({ commandId, ...body }: CreateTaskSeriesRequest & { commandId: string }) =>
			api.createTaskSeries(body, commandId),
		invalidate: () => [taskKeys.seriesLists()],
		successToast: 'Recurring task added',
		inlineErrors: true
	});
}

export function taskSeriesActiveMutation() {
	return createResourceMutation({
		fn: ({ id, active, commandId }: MoveVars & { active: boolean }) =>
			api.setTaskSeriesActive(id, active, commandId),
		writes: ({ id }, series) => [[taskKeys.seriesDetail(id), series]],
		invalidate: () => [taskKeys.seriesLists()],
		invalidateOnError: ({ id }) => [taskKeys.seriesDetail(id), taskKeys.seriesLists()]
	});
}
