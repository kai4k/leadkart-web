/** The company's calendar: its business month, months moved, and the Indian financial-year quarter. */
import { businessDay } from './business-time.ts';

/** What a month is: `2026-11`. */
type Period = string;
export type { Period };

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The company's calendar at an instant: its business month and day of month (the shared business clock, India's day,
 * the same day Go's business-day offset gives), never the browser's or the server's own zone, so the server render and
 * the browser agree and no month Go has already locked is offered.
 */
export interface TargetCalendar {
	readonly thisMonth: Period;
	readonly day: number;
}

export function calendarAt(now: Date): TargetCalendar {
	const day = businessDay(now); // YYYY-MM-DD
	return { thisMonth: day.slice(0, 7), day: Number(day.slice(8, 10)) };
}

/** A month moved by `n` months (negative goes back). */
export function addMonths(period: Period, n: number): Period {
	const [year, month] = period.split('-').map(Number);
	const index = (year ?? 0) * 12 + ((month ?? 1) - 1) + n;
	return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** The Indian financial-year quarter of a month (Q1 = April to June, as the invoice numbers count). */
export function quarterOf(period: Period): {
	from: Period;
	to: Period;
	quarter: number;
	fyStart: number;
} {
	const [year = 1970, month = 1] = period.split('-').map(Number);
	const fyStart = month >= 4 ? year : year - 1;
	const quarter = Math.floor(((month - 1 + 9) % 12) / 3); // April = 0
	const from = addMonths(`${fyStart}-04`, quarter * 3);
	return { from, to: addMonths(from, 2), quarter: quarter + 1, fyStart };
}

/** What names a quarter ("Q3 FY 2026-27", `targets.quarter`): its number and the financial year's two years. */
export function quarterName(period: Period): { quarter: number; start: string; end: string } {
	const { quarter, fyStart } = quarterOf(period);
	return { quarter, start: String(fyStart), end: pad((fyStart + 1) % 100) };
}

/** The months an Owner or Administrator may reopen (with a reason): the twelve before this one, newest first. */
export const pastMonths = (cal: TargetCalendar): Period[] =>
	Array.from({ length: 12 }, (_, i) => addMonths(cal.thisMonth, -(i + 1)));
