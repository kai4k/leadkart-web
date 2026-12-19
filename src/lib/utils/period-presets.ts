/**
 * The named periods of an Indian business: days, months, quarters and the April-to-March financial year, as
 * CALENDAR dates (no zone; the caller says which day "today" is).
 */
import { CalendarDate, endOfMonth, startOfMonth } from '@internationalized/date';

export type PeriodPresetKey =
	| 'today'
	| 'yesterday'
	| 'this-month'
	| 'last-month'
	| 'this-quarter'
	| 'last-quarter'
	| 'this-fy'
	| 'last-fy';

export interface PeriodPreset {
	key: PeriodPresetKey;
	label: string;
}

interface Period {
	start: CalendarDate;
	end: CalendarDate;
}

const FY_FIRST_MONTH = 4;

export function fyOf(day: CalendarDate): Period & { label: string } {
	const year = day.month >= FY_FIRST_MONTH ? day.year : day.year - 1;
	return {
		start: new CalendarDate(year, FY_FIRST_MONTH, 1),
		end: new CalendarDate(year + 1, FY_FIRST_MONTH - 1, 31),
		label: `FY ${year}-${String((year + 1) % 100).padStart(2, '0')}`
	};
}

export function quarterOf(day: CalendarDate): Period & { label: string } {
	const fy = fyOf(day);
	const index = Math.floor(((day.month - FY_FIRST_MONTH + 12) % 12) / 3);
	const start = fy.start.add({ months: index * 3 });
	return {
		start,
		end: endOfMonth(start.add({ months: 2 })),
		label: `Q${index + 1} ${fy.label}`
	};
}

const month = (day: CalendarDate): Period => ({ start: startOfMonth(day), end: endOfMonth(day) });
const single = (day: CalendarDate): Period => ({ start: day, end: day });
const bounds = ({ start, end }: Period): Period => ({ start, end });

const PRESETS: Record<PeriodPresetKey, { label: string; range: (today: CalendarDate) => Period }> =
	{
		today: { label: 'Today', range: single },
		yesterday: { label: 'Yesterday', range: (today) => single(today.subtract({ days: 1 })) },
		'this-month': { label: 'This month', range: month },
		'last-month': { label: 'Last month', range: (today) => month(today.subtract({ months: 1 })) },
		'this-quarter': { label: 'This quarter', range: (today) => bounds(quarterOf(today)) },
		'last-quarter': {
			label: 'Last quarter',
			range: (today) => bounds(quarterOf(quarterOf(today).start.subtract({ days: 1 })))
		},
		'this-fy': { label: 'This FY', range: (today) => bounds(fyOf(today)) },
		'last-fy': { label: 'Last FY', range: (today) => bounds(fyOf(today.subtract({ years: 1 }))) }
	};

/** In the order a person reads them. "Custom" is the date picker itself. */
export const PERIOD_PRESETS: readonly PeriodPreset[] = (
	Object.keys(PRESETS) as PeriodPresetKey[]
).map((key) => ({ key, label: PRESETS[key].label }));

/** The periods a feed of events is read by. */
export const DAY_PRESETS: readonly PeriodPresetKey[] = [
	'today',
	'yesterday',
	'this-month',
	'last-month'
];

export const presetRange = (key: PeriodPresetKey, today: CalendarDate): Period =>
	PRESETS[key].range(today);

export function matchPreset(range: Period, today: CalendarDate): PeriodPresetKey | null {
	const same = (key: PeriodPresetKey) => {
		const { start, end } = presetRange(key, today);
		return start.compare(range.start) === 0 && end.compare(range.end) === 0;
	};
	return PERIOD_PRESETS.find((p) => same(p.key))?.key ?? null;
}
