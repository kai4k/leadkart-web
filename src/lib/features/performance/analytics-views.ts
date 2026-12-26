/** Pure view-models of the scorecards, leaderboard and growth screens: URL to Go query, and what is shown. */
import { parseDate, type CalendarDate } from '@internationalized/date';
import { calendarAt } from '#lib/utils/business-calendar.ts';
import { isDateOnly } from '#lib/utils/date-only.ts';
import { formatBps, formatCount, formatMoneyShort } from '#lib/utils/format.ts';
import { fyOf, presetRange, type PeriodPresetKey } from '#lib/utils/period-presets.ts';
import type { MemberScorecard, ScorecardNode, Scorecards } from './schemas.ts';
import type { Metric } from './view-models.ts';

export const PRESETS: readonly PeriodPresetKey[] = [
	'this-month',
	'last-month',
	'this-quarter',
	'last-quarter',
	'this-fy',
	'last-fy'
];
export const COMPARES = ['previous_period', 'previous_year'] as const;
export const BOARD_METRICS = ['sales', 'collections', 'conversions', 'calls'] as const;

/** The business day, as a calendar date. */
export function today(now: Date = new Date()): CalendarDate {
	const { thisMonth, day } = calendarAt(now);
	return parseDate(`${thisMonth}-${String(day).padStart(2, '0')}`);
}

type Params = Pick<URLSearchParams, 'get'>;

const oneOf = <T extends string>(values: readonly T[], value: string | null): T | undefined =>
	values.find((v) => v === value);

/** `from`/`to` of the URL (both, or this month) and `compare`: what Go takes. */
export function periodParams(params: Params, day: CalendarDate): Record<string, string> {
	const from = params.get('from') ?? '';
	const to = params.get('to') ?? '';
	const month = presetRange('this-month', day);
	const picked = isDateOnly(from) && isDateOnly(to);
	const compare = oneOf(COMPARES, params.get('compare'));
	return {
		from: picked ? from : month.start.toString(),
		to: picked ? to : month.end.toString(),
		...(compare ? { compare } : {})
	};
}

export function leaderboardParams(params: Params, day: CalendarDate): Record<string, string> {
	const { from, to } = periodParams(params, day) as { from: string; to: string };
	return {
		metric: oneOf(BOARD_METRICS, params.get('metric')) ?? 'sales',
		board: params.get('board') === 'team' ? 'team' : 'company',
		limit: '20',
		from,
		to
	};
}

/** The first calendar year of the financial years offered, newest first. */
export const fyYears = (day: CalendarDate): number[] =>
	Array.from({ length: 5 }, (_, i) => fyOf(day).start.year - i);

/** `2026-27`, as Go's `fy` takes it. */
export const fyKey = (year: number): string =>
	`${year}-${String((year + 1) % 100).padStart(2, '0')}`;

export function growthParams(params: Params, day: CalendarDate): Record<string, string> {
	const years = fyYears(day);
	const year = years.find((y) => fyKey(y) === params.get('fy')) ?? (years[0] as number);
	return {
		fy: fyKey(year),
		...(params.get('compare') === 'true' ? { compare_fy: fyKey(year - 1) } : {})
	};
}

export const boardValue = (metric: string, value: number): string =>
	metric === 'sales' || metric === 'collections' ? formatMoneyShort(value) : formatCount(value);

export const growthValue = (metric: string, value: number | undefined): string => {
	if (value === undefined) return '—';
	if (metric.endsWith('_paise')) return formatMoneyShort(value);
	return metric.endsWith('_bps') ? formatBps(value) : formatCount(value);
};

/** The member's sales by the company's basis. */
export const salesOf = (
	basis: string,
	m: { orders_paise: number; net_invoiced_paise: number }
): number => (basis === 'booked' ? m.orders_paise : m.net_invoiced_paise);

/** The figure each activity target counts (Go's `achievedOf`). */
export const ACHIEVED: Record<Metric, keyof MemberScorecard['metrics']> = {
	calls: 'calls',
	connected_calls: 'connected',
	new_customers: 'new_customers',
	collections_paise: 'collected_paise',
	quotations: 'quotations',
	orders: 'orders'
};

/** The tree without leavers, keeping those whom someone shown reports to (the tree is in preorder). */
function withoutLeavers(nodes: readonly ScorecardNode[]): ScorecardNode[] {
	const managers = new Set<string | undefined>();
	const shown: ScorecardNode[] = [];
	for (const n of nodes.toReversed()) {
		if (n.left && !managers.has(n.membership_id)) continue;
		managers.add(n.reports_to);
		shown.push(n);
	}
	return shown.reverse();
}

/** Rows of the tree; leavers are left out unless asked for. Each row's figures are the member's whole team's. */
export function scorecardRows(data: Scorecards, showLeft: boolean) {
	return (showLeft ? data.nodes : withoutLeavers(data.nodes)).map((node) => ({
		node,
		sales: salesOf(data.basis, node.team),
		calls: node.team.calls,
		targetBps: targetBps(data.basis, node)
	}));
}

/** The member's own sales as a share of their own sales target, in basis points. */
function targetBps(basis: string, node: ScorecardNode): number | null {
	const target = node.sales_target_paise;
	return target ? Math.round((salesOf(basis, node.own) * 10_000) / target) : null;
}

/** Change against the compared period in percent; none without a base. */
export function changePercent(now: number, before: number | undefined): number | undefined {
	return before ? Math.round(((now - before) * 1000) / Math.abs(before)) / 10 : undefined;
}
