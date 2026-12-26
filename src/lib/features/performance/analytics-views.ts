/** Pure view-models of the scorecards, leaderboard and growth screens: URL to Go query, and what is shown. */
import { parseDate, type CalendarDate } from '@internationalized/date';
import { calendarAt } from '#lib/utils/business-calendar.ts';
import { isDateOnly } from '#lib/utils/date-only.ts';
import { formatBps, formatCount, formatMoneyShort } from '#lib/utils/format.ts';
import { fyOf, presetRange, type PeriodPresetKey } from '#lib/utils/period-presets.ts';
import type { ScorecardNode, Scorecards } from './schemas.ts';

export const PRESETS: readonly PeriodPresetKey[] = [
	'this-month',
	'last-month',
	'this-quarter',
	'last-quarter',
	'this-fy',
	'last-fy'
];
export const COMPARES = ['previous_period', 'previous_year'] as const;
type BoardMetric = 'sales' | 'collections' | 'conversions' | 'calls';
// analytics-views.test.ts fails typecheck when this union and Go's `metric` enum differ
const BOARD_FORMATS: Record<BoardMetric, (value: number) => string> = {
	sales: formatMoneyShort,
	collections: formatMoneyShort,
	conversions: formatCount,
	calls: formatCount
};
export const BOARD_METRICS = Object.keys(BOARD_FORMATS) as BoardMetric[];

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

/** `teamBoard`: the caller may see it; without that the address's `board=team` is the company board. */
export function leaderboardParams(params: Params, day: CalendarDate, teamBoard: boolean) {
	const { from, to } = periodParams(params, day) as { from: string; to: string };
	return {
		metric: oneOf(BOARD_METRICS, params.get('metric')) ?? 'sales',
		board: teamBoard && params.get('board') === 'team' ? 'team' : 'company',
		from,
		to
	};
}

/** `2026-27`, as Go's `fy` takes it. */
const fyKey = (year: number): string => `${year}-${String((year + 1) % 100).padStart(2, '0')}`;

/** The URL's financial year, or the running one; which years exist is Go's `financial_years`. */
export function growthParams(params: Params, day: CalendarDate): Record<string, string> {
	const asked = params.get('fy') ?? '';
	const fy = /^\d{4}-\d{2}$/.test(asked) ? asked : fyKey(fyOf(day).start.year);
	return {
		fy,
		...(params.get('compare') === 'true' ? { compare_fy: fyKey(Number(fy.slice(0, 4)) - 1) } : {})
	};
}

export const boardValue = (metric: BoardMetric, value: number): string =>
	BOARD_FORMATS[metric](value);

export const growthValue = (metric: string, value: number | undefined): string => {
	if (value === undefined) return '—';
	if (metric.endsWith('_paise')) return formatMoneyShort(value);
	return metric.endsWith('_bps') ? formatBps(value) : formatCount(value);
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
	const names = new Map(data.nodes.map((n) => [n.membership_id, n.name]));
	return (showLeft ? data.nodes : withoutLeavers(data.nodes)).map((node) => ({
		node,
		manager: names.get(node.reports_to ?? ''),
		sales: node.team_performance.sales_paise,
		calls: node.team.calls,
		achievedBps: node.team_performance.sales_achieved_bps
	}));
}
