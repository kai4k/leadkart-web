import type { StatusRow } from '#lib/components/data/status-row.ts';
import { countItems, dayStatus, hours, reportState } from '#lib/utils/day-figures.ts';
import { formatClock, formatCount } from '#lib/utils/format.ts';
import type { TeamRow, TeamSummary } from './schemas';

const openTasks = ({ tasks }: TeamRow) =>
	[
		`${formatCount(tasks.open)} open`,
		tasks.overdue ? `${formatCount(tasks.overdue)} overdue` : '',
		tasks.in_review ? `${formatCount(tasks.in_review)} in review` : ''
	]
		.filter(Boolean)
		.join(' · ');

export function teamRow(r: TeamRow): StatusRow {
	const status = dayStatus(r.status as Parameters<typeof dayStatus>[0]);
	return {
		id: r.member.id,
		title: r.member.name,
		sub: openTasks(r),
		meta: r.started_at ? formatClock(r.started_at) : '',
		stateLabel: status.label,
		stateVariant: status.variant
	};
}

export const memberItems = (r: TeamRow) =>
	[
		{ label: 'Started', value: r.started_at ? formatClock(r.started_at) : '' },
		{ label: 'Ended', value: r.ended_at ? formatClock(r.ended_at) : '' },
		{ label: 'Worked', value: r.worked_minutes ? hours(r.worked_minutes) : '' },
		{ label: 'Daily report', value: r.report_state ? reportState(r.report_state).label : '' },
		{ label: 'Tasks', value: openTasks(r) },
		...countItems(r.counts)
	].filter((f) => f.value);

const SUMMARY: ReadonlyArray<[keyof TeamSummary & string, string]> = [
	['working', 'Working'],
	['not_started', 'Not started'],
	['on_leave', 'On leave'],
	['late', 'Late'],
	['absent', 'Absent'],
	['reports_to_review', 'Reports to review'],
	['leave_to_decide', 'Leave to decide'],
	['corrections_to_decide', 'Corrections to decide'],
	['tasks_to_review', 'Tasks to review']
];

export const summaryTiles = (summary: TeamSummary) =>
	SUMMARY.map(([key, label]) => ({ key, label, value: formatCount(Number(summary[key])) }));
