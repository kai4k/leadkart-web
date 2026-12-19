/**
 * Pure view-models of the Targets report: the company's calendar (its business month and day, the clock Go locks
 * months by), the months and the Indian financial-year quarter a view reads, a node turned into a row and into the
 * four numbers of its detail, and the helpers of the "Set targets" grid (spread a quarter over its months, copy last
 * month, the plans a save sends). Money is integer paise throughout; nothing here adds up a team (Go rolls the tree
 * up).
 */
import { businessDay } from '#lib/utils/business-time.ts';
import { formatMoneyShort, percentOf } from '#lib/utils/format.ts';
import type { Period, SetTargetsPlan, TargetNode } from './schemas.ts';

export type TargetView = 'month' | 'quarter' | 'set';
export const TARGET_VIEWS: readonly TargetView[] = ['month', 'quarter', 'set'];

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

/** The months of a quarter that are not past (the ones Go still lets a manager set). */
export function openMonthsOf(period: Period): Period[] {
	const { from } = quarterOf(period);
	return [from, addMonths(from, 1), addMonths(from, 2)].filter((m) => m >= period);
}

/** The months a view reads. `set` works on one month, chosen by the caller (this month by default). */
export function viewRange(
	view: TargetView,
	cal: TargetCalendar,
	setMonth: Period = cal.thisMonth
): { from: Period; to: Period } {
	if (view === 'quarter') {
		const { from, to } = quarterOf(cal.thisMonth);
		return { from, to };
	}
	if (view === 'set') return { from: setMonth, to: setMonth };
	return { from: cal.thisMonth, to: cal.thisMonth };
}

/** Days in a month of `period`. */
export function daysInMonth(period: Period): number {
	const [year, month] = period.split('-').map(Number);
	return new Date(year ?? 1970, month ?? 1, 0).getDate();
}

/** The days left of this month after today (the per-day pace a member is held to). */
export const daysLeft = (cal: TargetCalendar): number => daysInMonth(cal.thisMonth) - cal.day;

/** How far a range is through, 0..1: 0 before it starts, 1 once it ended (the pace a member is held to). */
export function elapsedShare(range: { from: Period; to: Period }, cal: TargetCalendar): number {
	if (cal.thisMonth < range.from) return 0;
	if (cal.thisMonth > range.to) return 1;
	let total = 0;
	let elapsed = 0;
	for (let m = range.from; m <= range.to; m = addMonths(m, 1)) {
		const days = daysInMonth(m);
		total += days;
		if (m < cal.thisMonth) elapsed += days;
		else if (m === cal.thisMonth) elapsed += cal.day;
	}
	return total === 0 ? 0 : Math.min(1, elapsed / total);
}

type RowTone = 'neutral' | 'warning';

export interface TargetRowView {
	id: string;
	depth: number;
	name: string;
	/** the number the row measures: the member's team (themself alone when nobody reports to them) */
	targetPaise: number | null;
	achievedPaise: number;
	/** 0..100 of the target achieved (not capped: 112 reads 112), null without a target */
	percent: number | null;
	/** what is achieved and of what target, as the short amounts people say (₹5.1L, ₹6.5L) */
	achievedLabel: string;
	targetLabel: string | null;
	toGoLabel: string | null;
	tone: RowTone;
	active: boolean;
}

/** A member behind the pace of the period by more than this many points is at risk (the amber meter). */
const BEHIND_POINTS = 10;

/** One node as a row of the tree: the roll-up of their team, with the pace tone while the range is under way. */
export function targetRow(node: TargetNode, share: number): TargetRowView {
	const target = node.team_target_paise;
	const achieved = node.team_achieved_paise;
	const percent = percentOf(achieved, target);
	const behind =
		percent !== null && share > 0 && share < 1 && percent < share * 100 - BEHIND_POINTS;
	return {
		id: node.membership_id,
		depth: node.depth,
		name: node.name,
		targetPaise: target,
		achievedPaise: achieved,
		percent,
		achievedLabel: formatMoneyShort(achieved),
		targetLabel: target === null ? null : formatMoneyShort(target),
		toGoLabel: target === null ? null : formatMoneyShort(Math.max(0, target - achieved)),
		tone: behind ? 'warning' : 'neutral',
		active: node.active
	};
}

export interface TargetNumbers {
	targetPaise: number | null;
	achievedPaise: number;
	toGoPaise: number | null;
	/** what each remaining day has to bring in; null when the month is over, or no target is set */
	perDayPaise: number | null;
}

/** The four numbers of a member's detail (their own target, not their team's). */
export function targetNumbers(node: TargetNode, days: number): TargetNumbers {
	const target = node.target_paise;
	const toGo = target === null ? null : Math.max(0, target - node.achieved_paise);
	return {
		targetPaise: target,
		achievedPaise: node.achieved_paise,
		toGoPaise: toGo,
		perDayPaise: toGo === null || days <= 0 ? null : Math.ceil(toGo / days)
	};
}

/** `total` over `months` months, whole paise, the last month taking the remainder (they add up exactly). */
export function spreadEvenly(total: number, months: number): number[] {
	if (months <= 0) return [];
	const each = Math.floor(total / months);
	return Array.from({ length: months }, (_, i) =>
		i === months - 1 ? total - each * (months - 1) : each
	);
}

/**
 * "Copy last month": last month's target of every member who had one. A member with none last month (a new joiner,
 * someone first set this month) is left as they are, never cleared.
 */
export function copiedFromLastMonth(
	rows: readonly TargetNode[],
	last: ReadonlyMap<string, number | null>
): Record<string, number> {
	const out: Record<string, number> = {};
	for (const node of rows) {
		const value = last.get(node.membership_id);
		if (value !== null && value !== undefined) out[node.membership_id] = value;
	}
	return out;
}

/** A product line as edited in the grid (the name is for display only). */
export interface LineEdit {
	product_id: string;
	name: string;
	quantity: number;
}

/**
 * The plans a save sends: only the members whose typed value differs from what is stored, or whose product lines
 * were edited, each with the version it was read at. A member whose lines were not edited sends none (Go keeps
 * the stored ones).
 */
export function changedPlans(
	nodes: readonly TargetNode[],
	typed: ReadonlyMap<string, number | null>,
	lines: ReadonlyMap<string, readonly LineEdit[]> = new Map()
): SetTargetsPlan[] {
	const plans: SetTargetsPlan[] = [];
	for (const node of nodes) {
		const id = node.membership_id;
		const value = typed.has(id) ? (typed.get(id) ?? null) : node.target_paise;
		const edited = lines.get(id);
		if (value === node.target_paise && edited === undefined) continue;
		plans.push({
			membership_id: id,
			value_paise: value,
			...(edited
				? { lines: edited.map((l) => ({ product_id: l.product_id, quantity: l.quantity })) }
				: {}),
			expected_version: node.version
		});
	}
	return plans;
}

/** The product lines of a node as the grid edits them. */
export function nodeLines(node: TargetNode): LineEdit[] {
	return node.products.map((p) => ({
		product_id: p.product_id,
		name: p.name ?? p.product_id,
		quantity: p.target_qty
	}));
}

/** The months an Owner or Administrator may reopen (with a reason): the twelve before this one, newest first. */
export const pastMonths = (cal: TargetCalendar): Period[] =>
	Array.from({ length: 12 }, (_, i) => addMonths(cal.thisMonth, -(i + 1)));

export type TargetBand = 'below' | 'on_track' | 'above';

/**
 * Below 80 %, on track from 80 %, met from the full target; a row with no target is in no band. The raw amounts
 * decide: a rounded percent would call 99.6 % met.
 */
export function achievementBand(achieved: number, target: number | null): TargetBand | null {
	if (target === null || target <= 0) return null;
	if (achieved >= target) return 'above';
	return achieved * 100 >= target * 80 ? 'on_track' : 'below';
}

/**
 * The rows the list shows, from Go's pre-order tree. A team is that member and everyone under them, indented from the
 * member. A band, a search or another sort breaks the tree apart, so those rows are flat (depth 0).
 */
export function targetList(
	nodes: readonly TargetNode[],
	by: { team: string | undefined; band: string | undefined; search: string; sort: string }
): { node: TargetNode; depth: number }[] {
	let scope = nodes;
	if (by.team) {
		const from = nodes.findIndex((n) => n.membership_id === by.team);
		const root = nodes[from];
		if (!root) return [];
		const next = nodes.findIndex((n, i) => i > from && n.depth <= root.depth);
		scope = nodes.slice(from, next === -1 ? undefined : next);
	}
	const base = scope[0]?.depth ?? 0;
	const term = by.search.trim().toLowerCase();
	// the share of the target, -1 without one (those sort last)
	const ratio = (n: TargetNode) =>
		n.team_target_paise ? n.team_achieved_paise / n.team_target_paise : -1;
	const flat = Boolean(by.band || term) || by.sort !== 'team:asc';
	const kept = scope.filter(
		(n) =>
			(!by.band || achievementBand(n.team_achieved_paise, n.team_target_paise) === by.band) &&
			(!term || n.name.toLowerCase().includes(term))
	);
	const byName = (a: TargetNode, b: TargetNode) => a.name.localeCompare(b.name);
	if (by.sort === 'name:asc') kept.sort(byName);
	if (by.sort === 'achievement:desc') {
		kept.sort((a, b) => ratio(b) - ratio(a) || byName(a, b));
	}
	return kept.map((node) => ({ node, depth: flat ? 0 : node.depth - base }));
}
