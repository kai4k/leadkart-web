import type { PatchWorkdayPolicy, RulesForm, WorkdayPolicy } from './schemas';

/** Go counts weekdays from 0 (Sunday). */
export const WEEKDAYS = [
	'Sunday',
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday'
] as const;

export const SATURDAY_WEEKS = ['1st', '2nd', '3rd', '4th', '5th'] as const;

/** Minutes after midnight as `HH:MM`. */
export const clockOf = (minute: number): string =>
	`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

const minuteOf = (clock: string): number => {
	const [h, m] = clock.split(':').map(Number);
	return (h ?? 0) * 60 + (m ?? 0);
};

export const rulesForm = (p: WorkdayPolicy): RulesForm => ({
	work_start: clockOf(p.work_start_minute),
	late_grace_minutes: String(p.late_grace_minutes),
	half_day_min_minutes: String(p.half_day_min_minutes),
	full_day_min_minutes: String(p.full_day_min_minutes),
	weekly_off_weekdays: p.weekly_off_weekdays.map(String),
	saturday_off_weeks: p.saturday_off_weeks.map(String)
});

const numbers = (values: readonly string[]): number[] => values.map(Number).sort((a, b) => a - b);

export const rulesPatch = (version: number, f: RulesForm): PatchWorkdayPolicy => ({
	expected_version: version,
	work_start_minute: minuteOf(f.work_start),
	late_grace_minutes: Number(f.late_grace_minutes),
	half_day_min_minutes: Number(f.half_day_min_minutes),
	full_day_min_minutes: Number(f.full_day_min_minutes),
	weekly_off_weekdays: numbers(f.weekly_off_weekdays),
	saturday_off_weeks: numbers(f.saturday_off_weeks)
});

export const weekdayNames = (days: readonly number[]): string =>
	days.map((d) => WEEKDAYS[d]).join(', ') || 'None';

export const saturdayNames = (weeks: readonly number[]): string =>
	weeks.map((w) => SATURDAY_WEEKS[w - 1]).join(', ') || 'None';
