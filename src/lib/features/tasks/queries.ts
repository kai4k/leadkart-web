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
