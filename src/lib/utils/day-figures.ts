/** A member's day as figures and states: attendance and the daily report, read by several features. */
import type { PeopleDayCounts } from '#lib/api/generated/contract/people.ts';
import type * as z from 'zod';
import { formatCount, formatMoney } from './format.ts';
import { defineStatusMap } from './status-badge-map.ts';

type DayStatus =
	| 'present'
	| 'late'
	| 'half_day'
	| 'absent'
	| 'on_leave'
	| 'half_day_leave'
	| 'holiday'
	| 'weekly_off'
	| 'working'
	| 'not_started'
	| 'not_ended'
	| 'not_joined'
	| 'left';
type DayCounts = z.output<typeof PeopleDayCounts>;

export const dayStatus = defineStatusMap<DayStatus>({
	present: { label: 'Present', variant: 'success' },
	late: { label: 'Late', variant: 'warning' },
	half_day: { label: 'Half day', variant: 'warning' },
	absent: { label: 'Absent', variant: 'danger' },
	on_leave: { label: 'On leave', variant: 'info' },
	half_day_leave: { label: 'Half-day leave', variant: 'info' },
	holiday: { label: 'Holiday', variant: 'neutral' },
	weekly_off: { label: 'Weekly off', variant: 'neutral' },
	working: { label: 'Working', variant: 'info' },
	not_started: { label: 'Not started', variant: 'neutral' },
	not_ended: { label: 'Not ended', variant: 'warning' },
	not_joined: { label: 'Not joined', variant: 'neutral' },
	left: { label: 'Left', variant: 'neutral' }
});

export const hours = (minutes: number): string =>
	`${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;

const STATES: Record<
	string,
	{ label: string; variant: 'neutral' | 'warning' | 'success' | 'danger' }
> = {
	draft: { label: 'Draft', variant: 'neutral' },
	submitted: { label: 'Submitted', variant: 'warning' },
	approved: { label: 'Approved', variant: 'success' },
	returned: { label: 'Sent back', variant: 'danger' }
};

export const reportState = (state: string) =>
	STATES[state] ?? { label: state, variant: 'neutral' as const };

const COUNTS: ReadonlyArray<[keyof DayCounts, string, (n: number) => string]> = [
	['calls', 'Calls', formatCount],
	['calls_connected', 'Calls connected', formatCount],
	['leads_touched', 'Leads worked', formatCount],
	['leads_converted', 'Leads converted', formatCount],
	['follow_ups_due', 'Follow-ups due', formatCount],
	['follow_ups_on_time', 'Follow-ups on time', formatCount],
	['follow_ups_late', 'Follow-ups late', formatCount],
	['follow_ups_missed', 'Follow-ups missed', formatCount],
	['open_overdue_follow_ups', 'Follow-ups overdue', formatCount],
	['quotations', 'Quotations', formatCount],
	['orders', 'Orders', formatCount],
	['orders_paise', 'Order value', formatMoney],
	['collected_paise', 'Collected', formatMoney],
	['tasks_completed', 'Tasks done', formatCount]
];

/** The day's figures as label and value; none when Go has not counted them yet. */
export const countItems = (counts: DayCounts | null | undefined) =>
	counts ? COUNTS.map(([key, label, show]) => ({ label, value: show(Number(counts[key])) })) : [];
