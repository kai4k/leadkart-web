/** Pure view-models of the scorecards, leaderboard and growth screens: URL to Go query, and what is shown. */
import { parseDate, type CalendarDate } from '@internationalized/date';
import type * as z from 'zod';
import { GrowthFigures, LeaderboardMetric } from '#lib/api/generated/contract/analytics.ts';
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
export type BoardMetric = z.infer<typeof LeaderboardMetric>;
export type GrowthMetric = keyof typeof GrowthFigures.shape;

/** What is shown for one of Go's metrics: the message id of its name and how its values read. */
type Shown = { label: string; format: (value: number) => string };

export const BOARD: Record<BoardMetric, Shown> = {
	sales: { label: 'leaderboard.metrics.sales', format: formatMoneyShort },
	collections: { label: 'leaderboard.metrics.collections', format: formatMoneyShort },
	conversions: { label: 'leaderboard.metrics.conversions', format: formatCount },
	calls: { label: 'leaderboard.metrics.calls', format: formatCount }
};
export const BOARD_METRICS = LeaderboardMetric.options;

export const GROWTH: Record<GrowthMetric, Shown> = {
	sales_paise: { label: 'growth.names.sales_paise', format: formatMoneyShort },
	credited_paise: { label: 'growth.names.credited_paise', format: formatMoneyShort },
	collected_paise: { label: 'growth.names.collected_paise', format: formatMoneyShort },
	refunded_paise: { label: 'growth.names.refunded_paise', format: formatMoneyShort },
	customers_new: { label: 'growth.names.customers_new', format: formatCount },
	customers_active: { label: 'growth.names.customers_active', format: formatCount },
	customers_lapsed: { label: 'growth.names.customers_lapsed', format: formatCount },
	leads_new: { label: 'growth.names.leads_new', format: formatCount },
	leads_converted: { label: 'growth.names.leads_converted', format: formatCount },
	conversion_bps: { label: 'growth.names.conversion_bps', format: formatBps },
	purchased_leads: { label: 'growth.names.purchased_leads', format: formatCount },
	purchased_converted: { label: 'growth.names.purchased_converted', format: formatCount },
	team_size: { label: 'growth.names.team_size', format: formatCount }
};
export const GROWTH_METRICS = GrowthFigures.keyof().options;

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
	BOARD[metric].format(value);

/** `undefined`: nothing to compare against. */
export const growthValue = (metric: GrowthMetric, value: number | undefined): string =>
	value === undefined ? '—' : GROWTH[metric].format(value);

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
