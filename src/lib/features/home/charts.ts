/**
 * Geometry of the two small charts on Home (sales against target, collections by day), as pure functions: the
 * numbers in, SVG coordinates out. A chart always carries its values in words beside it (the caller prints them),
 * so the drawing is a picture of numbers that are already readable.
 */
import type { HomeWidgets } from './schemas.ts';

export const CHART = { width: 320, height: 160, left: 44, right: 12, top: 14, bottom: 26 } as const;

type Sales = NonNullable<HomeWidgets['sales_target']>;

export interface SalesChart {
	/** the cumulative line and the area under it, as SVG path data */
	readonly line: string;
	readonly area: string;
	/** the goal line (y) and the straight pace from the origin to the end of the month */
	readonly goalY: number;
	readonly pace: { x1: number; y1: number; x2: number; y2: number };
	/** where today stands */
	readonly today: { x: number; y: number };
	/** x of the first, middle-ish and last day labels, and y of the 0, half and goal labels */
	readonly xTicks: ReadonlyArray<{ day: number; x: number }>;
	readonly yTicks: ReadonlyArray<{ paise: number; y: number }>;
}

const r = (n: number): number => Math.round(n * 10) / 10;

export function salesChart(d: Sales): SalesChart {
	const { width, height, left, right, top, bottom } = CHART;
	const days = Math.max(2, d.days);
	const x = (day: number) => left + ((day - 1) / (days - 1)) * (width - left - right);
	const goal = Math.max(1, d.goal_paise);
	const y = (paise: number) => top + (1 - Math.min(1, paise / goal)) * (height - top - bottom);
	const base = y(0);
	const pts = d.series.map((p) => [x(p.day), y(p.paise)] as const);
	const line = pts.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${r(px)},${r(py)}`).join(' ');
	const last = pts[pts.length - 1];
	const first = pts[0];
	const area =
		first && last ? `${line} L${r(last[0])},${r(base)} L${r(first[0])},${r(base)} Z` : '';
	// the pace: where the month ends if every remaining day sold what the days so far averaged
	const perDay = d.day > 0 ? d.sold_paise / d.day : 0;
	const pace = {
		x1: x(1),
		y1: base,
		x2: x(days),
		y2: y(perDay * days)
	};
	const ticks = [1, Math.round(days / 4), Math.round(days / 2), Math.round((3 * days) / 4), days];
	return {
		line,
		area,
		goalY: r(y(goal)),
		pace: { x1: r(pace.x1), y1: r(pace.y1), x2: r(pace.x2), y2: r(pace.y2) },
		today: last ? { x: r(last[0]), y: r(last[1]) } : { x: r(x(1)), y: r(base) },
		xTicks: [...new Set(ticks)].map((day) => ({ day, x: r(x(day)) })),
		yTicks: [0, goal / 2, goal].map((paise) => ({ paise, y: r(y(paise)) }))
	};
}

/** How far ahead of (or behind) last month's pace the sales stand, in whole percent. */
export function aheadPercent(d: Pick<Sales, 'sold_paise' | 'previous_pace_paise'>): number {
	if (d.previous_pace_paise <= 0) return 0;
	return Math.round(((d.sold_paise - d.previous_pace_paise) / d.previous_pace_paise) * 100);
}

/** What each remaining day must sell to reach the goal, or null when the month is over or the goal is met. */
export function neededPerDay(
	d: Pick<Sales, 'sold_paise' | 'goal_paise' | 'day' | 'days'>
): number | null {
	const left = d.days - d.day;
	const gap = d.goal_paise - d.sold_paise;
	return left > 0 && gap > 0 ? Math.ceil(gap / left) : null;
}

/** Bar heights (0..1) of a day series, relative to the tallest day (an all-zero week stays flat). */
export function barHeights(paise: readonly number[]): number[] {
	const max = Math.max(0, ...paise);
	return paise.map((p) => (max > 0 ? p / max : 0));
}
