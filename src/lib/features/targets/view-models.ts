/**
 * Pure view-models of the Targets report: the months and the Indian financial-year quarter a view reads, a node
 * turned into a row and into the four numbers of its detail, and the two helpers of the "Set targets" grid (spread a
 * quarter over its months, copy last month). Money is integer paise throughout; nothing here adds up a team (Go
 * rolls the tree up).
 */
import { formatMoneyShort } from '#lib/utils/format.ts';
import type { Period, SetTargetsPlan, TargetNode } from './schemas.ts';

export type TargetView = 'month' | 'quarter' | 'set';
export const TARGET_VIEWS: Record<TargetView, { label: string }> = {
	month: { label: 'This month' },
	quarter: { label: 'Quarter' },
	set: { label: 'Set targets' }
};

const pad = (n: number) => String(n).padStart(2, '0');

/** The month a date falls in: `2026-11`. */
export function monthOf(date: Date): Period {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** A month moved by `n` months (negative goes back). */
export function addMonths(period: Period, n: number): Period {
	const [year, month] = period.split('-').map(Number);
	const index = (year ?? 0) * 12 + ((month ?? 1) - 1) + n;
	return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

/** The Indian financial-year quarter of a date (Q1 = April to June, as the invoice numbers count). */
export function quarterOf(date: Date): { from: Period; to: Period; label: string } {
	const month = date.getMonth(); // 0 = January
	const fyStartYear = month >= 3 ? date.getFullYear() : date.getFullYear() - 1;
	const quarter = Math.floor(((month + 9) % 12) / 3); // April = 0
	const from = addMonths(`${fyStartYear}-04`, quarter * 3);
	return {
		from,
		to: addMonths(from, 2),
		label: `Q${quarter + 1} FY ${fyStartYear}-${String((fyStartYear + 1) % 100).padStart(2, '0')}`
	};
}

/** The months a view reads. `set` works on one month, chosen by the caller (this month by default). */
export function viewRange(
	view: TargetView,
	now: Date,
	setMonth: Period = monthOf(now)
): { from: Period; to: Period } {
	if (view === 'quarter') {
		const { from, to } = quarterOf(now);
		return { from, to };
	}
	if (view === 'set') return { from: setMonth, to: setMonth };
	const month = monthOf(now);
	return { from: month, to: month };
}

/** Days in a month of `period`. */
export function daysInMonth(period: Period): number {
	const [year, month] = period.split('-').map(Number);
	return new Date(year ?? 1970, month ?? 1, 0).getDate();
}

/** How far a range is through, 0..1: 0 before it starts, 1 once it ended (the pace a member is held to). */
export function elapsedShare(range: { from: Period; to: Period }, now: Date): number {
	const [fy, fm] = range.from.split('-').map(Number);
	const [ty, tm] = range.to.split('-').map(Number);
	const start = new Date(fy ?? 1970, (fm ?? 1) - 1, 1).getTime();
	const end = new Date(ty ?? 1970, tm ?? 1, 1).getTime();
	return Math.min(1, Math.max(0, (now.getTime() - start) / (end - start)));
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
	/** `achieved of target` as the short amounts people say ("₹5.1L of ₹6.5L") */
	amountLabel: string;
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
	const percent = target && target > 0 ? Math.round((achieved / target) * 100) : null;
	const behind =
		percent !== null && share > 0 && share < 1 && percent < share * 100 - BEHIND_POINTS;
	return {
		id: node.membership_id,
		depth: node.depth,
		name: node.name,
		targetPaise: target,
		achievedPaise: achieved,
		percent,
		amountLabel:
			target === null
				? formatMoneyShort(achieved)
				: `${formatMoneyShort(achieved)} of ${formatMoneyShort(target)}`,
		toGoLabel: target === null ? null : `${formatMoneyShort(Math.max(0, target - achieved))} to go`,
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
export function targetNumbers(node: TargetNode, daysLeft: number): TargetNumbers {
	const target = node.target_paise;
	const toGo = target === null ? null : Math.max(0, target - node.achieved_paise);
	return {
		targetPaise: target,
		achievedPaise: node.achieved_paise,
		toGoPaise: toGo,
		perDayPaise: toGo === null || daysLeft <= 0 ? null : Math.ceil(toGo / daysLeft)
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

/** Rupees as typed (whole rupees) to paise; blank or not a number is "no target". */
export function rupeesToPaise(rupees: number | null): number | null {
	return rupees === null || !Number.isFinite(rupees) ? null : Math.round(rupees * 100);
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
