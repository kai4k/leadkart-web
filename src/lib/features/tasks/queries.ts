/**
 * TanStack Query hooks for a leaver's tasks. The answer of a bulk reassign is `{ assigned, skipped, remaining }`,
 * not a task, so every task read is re-read afterwards (rule 11 has nothing to write into). Every task move also moves
 * a lead's reminders and trails, so the trail of a task is under the same root.
 */
import { createQuery } from '@tanstack/svelte-query';
import { transferNamed } from '#lib/api/bulk-transfer.ts';
import { createResourceMutation } from '#lib/api/mutations.ts';
import { queryRoots } from '#lib/api/query-keys.ts';
import { createInfiniteList, type InfiniteList } from '#lib/hooks/index.ts';
import * as api from './api';
import { reassignAllTasks } from './service';
import type { BulkReassignResult, WorkItem } from './schemas';

const taskKeys = {
	all: queryRoots.tasks,
	of: (assignee: string) => [...taskKeys.all, 'of', assignee] as const,
	summary: (assignee: string) => [...taskKeys.all, 'summary', assignee] as const,
	assignments: (taskId: string) => [...taskKeys.all, 'assignments', taskId] as const
};

/** Every page of the open tasks held by `getAssignee()` (read reactively), loaded as the list scrolls. */
export function openTasksList(getAssignee: () => string): InfiniteList<WorkItem> {
	return createInfiniteList<WorkItem>({
		queryKey: () => taskKeys.of(getAssignee()),
		queryFn: ({ cursor, signal }) => api.listOpenTasksOf(getAssignee(), { cursor }, signal),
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
		queryKey: () => taskKeys.assignments(getTaskId()),
		queryFn: ({ cursor, signal }) => api.listWorkItemAssignments(getTaskId(), { cursor }, signal),
		enabled: () => Boolean(getTaskId())
	});
}

/** What to move: the named tasks, or everything of `from`. */
export type ReassignTasksVars = { to: string; reason: string } & (
	| { taskIds: readonly string[]; from?: undefined }
	| { from: string; taskIds?: undefined }
);

/** Reassign a leaver's tasks: `inlineErrors` (the dialog renders a 422 itself). */
export function reassignTasksMutation() {
	return createResourceMutation({
		fn: (vars: ReassignTasksVars): Promise<BulkReassignResult> =>
			vars.taskIds
				? transferNamed(
						(ids) =>
							api.bulkReassign({
								to_assignee_membership_id: vars.to,
								reason: vars.reason,
								work_item_ids: ids
							}),
						vars.taskIds
					)
				: reassignAllTasks({
						from_assignee_membership_id: vars.from,
						to_assignee_membership_id: vars.to,
						reason: vars.reason
					}),
		invalidate: () => [taskKeys.all],
		successToast: '',
		inlineErrors: true
	});
}
