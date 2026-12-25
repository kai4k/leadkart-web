import { parseDate } from '@internationalized/date';
import type { StatusRow } from '#lib/components/data/status-row.ts';
import { businessDay, businessInstant } from '#lib/utils/business-time.ts';
import {
	formatClock,
	formatDate,
	formatPeriodLong,
	formatWeekdayShort,
	plural
} from '#lib/utils/format.ts';
import { defineStatusMap } from '#lib/utils/status.ts';
import type {
	Correction,
	CorrectionBody,
	CorrectionBox,
	DayRow,
	MonthRow,
	MonthSummary
} from './schemas';

/** Go takes corrections for the last 31 days only (422 `outside_correction_window`). */
const CORRECTION_WINDOW_DAYS = 31;

export const correctionWindow = (now: Date) => {
	const max = parseDate(businessDay(now));
	return { min: max.subtract({ days: CORRECTION_WINDOW_DAYS }), max };
};

export const correctionState = defineStatusMap<Correction['state']>({
	pending: { label: 'Waiting', variant: 'warning' },
	approved: { label: 'Approved', variant: 'success' },
	rejected: { label: 'Rejected', variant: 'danger' },
	cancelled: { label: 'Withdrawn', variant: 'neutral' }
});

export const dayStatus = defineStatusMap<DayRow['status']>({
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

/** The month grid's short code per day status; a day with no status yet is a dot. */
const SHORT: Record<string, string> = {
	present: 'P',
	late: 'L',
	half_day: 'H',
	absent: 'A',
	on_leave: 'OL',
	half_day_leave: 'HL',
	holiday: 'HO',
	weekly_off: 'WO'
};

export const monthDayCell = (day: MonthRow['days'][number]) => {
	const status = dayStatus(day.status as DayRow['status']);
	const leave = day.leave_type_code ? ` (${day.leave_type_code})` : '';
	return {
		date: day.date,
		day: Number(day.date.slice(8)),
		code: SHORT[day.status] ?? '·',
		variant: day.status ? status.variant : ('neutral' as const),
		label: `${formatDate(day.date)}: ${day.status ? status.label + leave : 'to come'}`
	};
};

export const hours = (minutes: number): string =>
	`${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;

export const monthTotals = (r: MonthRow | MonthSummary): string =>
	[
		`${r.present} present`,
		`${r.late} late`,
		plural(r.half_days, 'half day', 'half days'),
		`${r.absent} absent`,
		`${r.leave_days} leave`,
		`${hours(r.worked_minutes)} worked`
	].join(' · ');

export const daySummaryLine = (byStatus: Record<string, number>): string =>
	Object.entries(byStatus)
		.filter(([, n]) => n > 0)
		.map(([status, n]) => `${dayStatus(status as DayRow['status']).label} ${n}`)
		.join(' · ');

export const dayTimes = (row: Pick<DayRow, 'started_at' | 'ended_at'>): string =>
	row.started_at
		? `${formatClock(row.started_at)} – ${row.ended_at ? formatClock(row.ended_at) : 'not ended'}`
		: '';

/** The twelve months up to this one, newest first. */
export const recentMonths = (now: Date) => {
	const current = parseDate(businessDay(now)).set({ day: 1 });
	return Array.from({ length: 12 }, (_, i) => {
		const value = current.subtract({ months: i }).toString().slice(0, 7);
		return { value, label: formatPeriodLong(value) };
	});
};

export const weekday = (date: string): string => formatWeekdayShort(parseDate(date).toDate('UTC'));

export const correctionRow = (c: Correction, box: CorrectionBox): StatusRow => {
	const state = correctionState(c.state);
	return {
		id: c.id,
		title: box === 'mine' ? formatDate(c.business_date) : c.member_name,
		sub: box === 'mine' ? c.reason : `${formatDate(c.business_date)} · ${c.reason}`,
		meta: '',
		stateLabel: state.label,
		stateVariant: state.variant
	};
};

/** The form's wall times are India's; Go takes instants. `member` only when it is someone else's day. */
export const correctionBody = (
	v: { business_date: string; start: string; end: string; reason: string },
	member?: string
): CorrectionBody => ({
	membership_id: member,
	business_date: v.business_date,
	started_at: v.start ? businessInstant(v.business_date, v.start) : undefined,
	ended_at: v.end ? businessInstant(v.business_date, v.end) : undefined,
	reason: v.reason.trim()
});
