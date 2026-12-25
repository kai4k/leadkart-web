/** Pure display shapes for tasks: the list screen and a leaver's handover. No async, no DOM. */
import { businessInstant } from '#lib/utils/business-time.ts';
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { formatDate, formatDateTime } from '#lib/utils/format.ts';
import { transferSummary, type TransferSummary } from '#lib/utils/transfer-summary.ts';
import {
	OPEN_STATES,
	type BulkReassignResult,
	type CreateTaskForm,
	type CreateTaskRequest,
	type CreateTaskSeriesRequest,
	type SeriesForm,
	type TaskSeries,
	type ListTasksParams,
	type TaskPriority,
	type TaskState,
	type TaskType,
	type WorkItemReview,
	type OpenState,
	type TaskCounts,
	type TaskCountsParams,
	type TasksHandoverSummary,
	type WorkItem
} from './schemas';

const STATE_LABEL: Readonly<Record<WorkItem['state'], string>> = {
	pending: 'Pending',
	in_progress: 'In progress',
	in_review: 'In review',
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

// ── The list screen ─────────────────────────────────────────────────

export const TYPE_LABEL: Readonly<Record<TaskType, string>> = {
	manual: 'Manual',
	follow_up: 'Follow-up',
	custom: 'Custom'
};

export const PRIORITY_LABEL: Readonly<Record<TaskPriority, string>> = {
	low: 'Low',
	medium: 'Medium',
	high: 'High',
	urgent: 'Urgent'
};

const STATE_VARIANT = {
	pending: 'neutral',
	in_progress: 'info',
	in_review: 'warning',
	overdue: 'danger',
	completed: 'success',
	cancelled: 'neutral'
} as const satisfies Record<TaskState, string>;

export const taskStateBadge = (state: TaskState) => ({
	label: STATE_LABEL[state],
	variant: STATE_VARIANT[state]
});

/** A choice list (`{ value, label }`) of a label map, in the map's order. */
export const taskOptions = <K extends string>(labels: Readonly<Record<K, string>>) =>
	Object.entries<string>(labels).map(([value, label]) => ({ value, label }));

export const STATE_OPTIONS = taskOptions({
	pending: STATE_LABEL.pending,
	in_progress: STATE_LABEL.in_progress,
	in_review: STATE_LABEL.in_review,
	completed: STATE_LABEL.completed,
	overdue: STATE_LABEL.overdue,
	cancelled: STATE_LABEL.cancelled
});

/** What the list's URL holds. */
export type TaskUrlFilters = {
	state?: string[];
	type?: string[];
	priority?: string[];
	open?: string;
	due_from?: string;
	due_to?: string;
};
/** People are page state: a member's id never goes in the URL. */
export type TaskPageFilters = { assignee?: string[]; team?: string };

const entries = <T extends string>(values: readonly string[] | undefined): T[] | undefined => {
	const kept = (values ?? []).filter((v) => v.trim() !== '') as T[];
	return kept.length ? kept : undefined;
};

/**
 * The list shows open tasks until the person asks for all (`open=false` in the URL). Go ANDs `open` with the states,
 * so a chosen state is not narrowed by the default, only by an explicit `open=true`.
 */
export const openOnly = (url: TaskUrlFilters): boolean =>
	url.open === 'true' || (url.open !== 'false' && !url.state?.length);

/** What picking "Open" or "All" (null) writes to the URL; the default is left out of it. */
export const openChoicePatch = (
	choice: string | null,
	url: TaskUrlFilters
): Pick<TaskUrlFilters, 'open'> => {
	if (choice === null) return { open: 'false' };
	return { open: url.state?.length ? 'true' : undefined };
};

/** An empty list's words. They never say whose tasks are listed: own, team or company is Go's by permission. */
export function taskListEmpty({ narrowed, open }: { narrowed: boolean; open: boolean }): {
	title: string;
	description: string;
} {
	if (narrowed) return { title: 'No tasks match', description: 'Change the filters to see more.' };
	return open
		? { title: 'No open tasks', description: 'Choose All to see finished and cancelled ones.' }
		: { title: 'No tasks yet', description: 'Tasks you can see are listed here.' };
}

/** A refusal with no sentence of its own (code-copy): it cannot know which field Go refused. */
export const TASK_REFUSED = 'The task was not accepted. Check the details and try again.';

/** The people a task may be moved to: everyone offered except its holder. */
export const otherMembers = <T extends { value: string }>(
	options: T[],
	holder: string | undefined
): T[] => options.filter((o) => o.value !== holder);

export function taskListParams(
	url: TaskUrlFilters,
	{ assignee, team }: TaskPageFilters = {},
	sort?: string
): ListTasksParams {
	const params: ListTasksParams = {
		state: entries(url.state),
		type: entries(url.type),
		priority: entries(url.priority),
		open: openOnly(url) ? true : undefined,
		due_from: url.due_from,
		due_to: url.due_to,
		assignee: entries(assignee),
		team: team || undefined,
		sort
	};
	return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined));
}

/** The counts that match the list shown: My tasks, the team's, or (no team to read) the caller's own. */
export const taskCountsParams = (teamOffered: boolean, mine: boolean): TaskCountsParams =>
	mine ? { mine: true } : teamOffered ? { include_team: true } : {};

/** The counts by status as badges; every state shows, so a zero is read as a zero. */
export const taskCountBadges = (counts: TaskCounts): Array<{ key: OpenState; label: string }> =>
	(
		[
			['pending', counts.total_pending],
			['in_progress', counts.total_in_progress],
			['overdue', counts.overdue]
		] as const
	).map(([key, n]) => ({ key, label: `${STATE_LABEL[key]} ${n}` }));

export function taskRow(task: WorkItem, holder: string) {
	return {
		id: task.id,
		title: task.title,
		sub: `${holder} · ${TYPE_LABEL[task.type]} · ${PRIORITY_LABEL[task.priority]} priority`,
		due: `Due ${formatDateTime(task.due_at)}`,
		state: taskStateBadge(task.state)
	};
}

export type TaskAction =
	'start' | 'complete' | 'submit' | 'approve' | 'return' | 'reassign' | 'cancel';

/** What a reviewed task adds: who the caller is to it. */
export interface TaskReview {
	required: boolean;
	/** the caller holds the task */
	mine: boolean;
	/** the caller is its reviewer */
	reviewer: boolean;
}

/**
 * Go's state machine: start from pending; complete, reassign and cancel while the task is open. A task that needs
 * review is submitted by its holder instead of completed; in review, its reviewer (or whoever may reassign it) but
 * never its holder approves or returns it.
 */
export function taskActions(
	state: TaskState,
	can: { manage: boolean; reassign: boolean },
	review: TaskReview = { required: false, mine: false, reviewer: false }
): TaskAction[] {
	const inReview = state === 'in_review';
	const working = (OPEN_STATES as readonly string[]).includes(state);
	if (!inReview && !working) return [];
	const decides = inReview && !review.mine && (review.reviewer || can.reassign);
	const offered: [TaskAction, boolean][] = [
		['start', can.manage && state === 'pending'],
		['complete', can.manage && working && !review.required],
		['submit', can.manage && working && review.required && review.mine],
		['approve', decides],
		['return', decides],
		['reassign', can.reassign],
		['cancel', can.manage]
	];
	return offered.filter(([, ok]) => ok).map(([action]) => action);
}

/** A reminder is for manual or custom work (Go: `remind_not_allowed`). */
export const mayRemind = (type: TaskType): boolean => type !== 'follow_up';

export const REMIND_OPTIONS = [
	{ value: '0', label: 'None' },
	{ value: '15', label: '15 minutes before' },
	{ value: '60', label: '1 hour before' },
	{ value: '1440', label: '1 day before' }
];

export function createTaskRequest({
	due_date,
	due_time,
	description,
	review_required,
	reviewer_membership_id,
	remind_before_minutes,
	...form
}: CreateTaskForm): CreateTaskRequest {
	const remind = Number(remind_before_minutes) as 0 | 15 | 60 | 1440;
	return {
		...form,
		...(description ? { description } : {}),
		...(review_required ? { review_required } : {}),
		...(review_required && reviewer_membership_id ? { reviewer_membership_id } : {}),
		...(remind && mayRemind(form.type) ? { remind_before_minutes: remind } : {}),
		due_at: businessInstant(due_date, due_time)
	};
}

// ── Recurring tasks ─────────────────────────────────────────────────

const REVIEW_WORD: Record<WorkItemReview['decision'], string> = {
	submitted: 'Submitted',
	approved: 'Approved',
	returned: 'Returned'
};

export const reviewItems = (reviews: WorkItemReview[], name: (id: string) => string) =>
	reviews.map((r) => ({
		label: `${REVIEW_WORD[r.decision]} by ${name(r.by_membership_id)} · ${formatDateTime(r.at)}`,
		value: r.comment || '—'
	}));

export const seriesRow = (series: TaskSeries, holder: string) => ({
	id: series.series_id,
	title: series.title,
	sub: `${holder} · ${seriesRule(series)}`,
	meta: series.active ? `Next on ${formatDate(series.next_on)}` : '',
	stateLabel: series.active ? 'Active' : 'Paused',
	stateVariant: (series.active ? 'success' : 'secondary') as BadgeVariant
});

/** 0 is Sunday, as Go counts. */
export const WEEKDAYS = [
	'Sunday',
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday'
];

const clock = (minute: number) =>
	`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

const ordinal = (n: number) =>
	`${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;

const listed = (words: string[]) =>
	words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : (words[0] ?? '');

/** "Every Monday and Thursday, due 18:00". */
export function seriesRule({
	recurrence,
	due_minute
}: Pick<TaskSeries, 'recurrence' | 'due_minute'>) {
	const { kind, weekdays = [], month_day = 1 } = recurrence;
	const when = {
		daily: 'Every day',
		weekly: `Every ${listed([...weekdays].sort().map((d) => WEEKDAYS[d]))}`,
		monthly:
			month_day === 31
				? 'On the last day of each month'
				: `On the ${ordinal(month_day)} of each month`
	}[kind];
	return `${when}, due ${clock(due_minute)}`;
}

export function seriesRequest(form: SeriesForm): CreateTaskSeriesRequest {
	const [hours, minutes] = form.due_time.split(':').map(Number);
	return {
		title: form.title,
		type: form.type,
		priority: form.priority,
		assigned_to_membership_id: form.assigned_to_membership_id,
		...(form.description ? { description: form.description } : {}),
		review_required: form.review_required,
		...(form.review_required && form.reviewer_membership_id
			? { reviewer_membership_id: form.reviewer_membership_id }
			: {}),
		recurrence: {
			kind: form.kind,
			...(form.kind === 'weekly' ? { weekdays: form.weekdays.map(Number) } : {}),
			...(form.kind === 'monthly' && form.month_day !== null ? { month_day: form.month_day } : {})
		},
		due_minute: hours * 60 + minutes,
		starts_on: form.starts_on,
		...(form.ends_on ? { ends_on: form.ends_on } : {})
	};
}
