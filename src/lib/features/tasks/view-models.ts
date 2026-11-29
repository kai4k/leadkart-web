/** Pure display shapes for a leaver's tasks. No async, no DOM. */
import { transferSummary, type TransferSummary } from '#lib/utils/transfer-summary.ts';
import {
	OPEN_STATES,
	type BulkReassignResult,
	type OpenState,
	type TasksHandoverSummary,
	type WorkItem
} from './schemas';

const STATE_LABEL: Readonly<Record<WorkItem['state'], string>> = {
	pending: 'Pending',
	in_progress: 'In progress',
	overdue: 'Overdue',
	completed: 'Done',
	cancelled: 'Cancelled'
};

/** A task's state in words ("In progress"), wherever a task is listed. */
export const taskStateLabel = (state: WorkItem['state']): string => STATE_LABEL[state];

/** The summary as badges: the states in working order, empty ones left out, and the open total. */
export function openTaskCounts(summary: TasksHandoverSummary): {
	total: number;
	states: Array<{ state: OpenState; label: string }>;
} {
	return {
		total: summary.open,
		states: OPEN_STATES.filter((s) => summary.open_by_state[s] > 0).map((state) => ({
			state,
			label: `${STATE_LABEL[state]} ${summary.open_by_state[state]}`
		}))
	};
}

/** The "waiting on a new owner" card: a headline and one badge per state; null when no task waits. */
export function tasksWaiting(
	summary: TasksHandoverSummary
): { headline: string; badges: Array<{ key: string; label: string }> } | null {
	const c = openTaskCounts(summary);
	if (c.total === 0) return null;
	return {
		headline: `${c.total} open ${c.total === 1 ? 'task' : 'tasks'}`,
		badges: c.states.map((s) => ({ key: s.state, label: s.label }))
	};
}

/** What a (possibly summed) bulk reassign did, each skipped task named by its title as the person saw it. */
export function taskReassignSummary(
	result: BulkReassignResult,
	rows: ReadonlyArray<Pick<WorkItem, 'id' | 'title'>>
): TransferSummary {
	const titles = new Map(rows.map((r) => [r.id, r.title]));
	return transferSummary(
		result,
		{ one: 'task', other: 'tasks' },
		(s) => s.work_item_id,
		(id) => titles.get(id) ?? id
	);
}
