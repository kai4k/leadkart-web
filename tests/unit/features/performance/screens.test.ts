/** Scorecards, leaderboard and growth, mounted over stubbed reads: what each shows, and what a filter writes. */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fake } from '../../../support/fake/vitest.ts';
import { NotFoundError } from '#lib/api/api-errors.ts';
import { formatDate, formatMoneyShort } from '#lib/utils/format.ts';
import {
	ActivityMetrics,
	Growth,
	MemberScorecard,
	Performance,
	ScorecardNode,
	Scorecards,
	ActivityChanges,
	GrowthChanges,
	GrowthFigures
} from '#lib/api/generated/contract/analytics.ts';

const h = vi.hoisted(() => ({
	url: 'http://localhost/reports',
	state: {} as Record<string, unknown>,
	cards: undefined as unknown,
	member: undefined as unknown,
	memberError: null as unknown,
	board: undefined as unknown,
	more: vi.fn(),
	growth: undefined as unknown,
	held: true,
	goto: vi.fn()
}));

vi.mock('$app/state', () => ({
	page: {
		data: {},
		get url() {
			return new URL(h.url);
		},
		get state() {
			return h.state;
		}
	}
}));
vi.mock('$app/navigation', () => ({
	beforeNavigate: vi.fn(),
	goto: h.goto,
	invalidate: vi.fn(),
	afterNavigate: vi.fn()
}));
vi.mock('#lib/features/auth/index.ts', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	can: () => h.held,
	session: { capabilities: {}, principal: { membershipId: 'me' } }
}));
vi.mock('#lib/features/performance/queries.ts', () => {
	const query = (data: () => unknown, error: () => unknown = () => null) => ({
		get data() {
			return data();
		},
		get error() {
			return error();
		},
		get isError() {
			return error() !== null;
		},
		isPending: false,
		isFetching: false,
		refetch: vi.fn()
	});
	return {
		scorecardsQuery: () => query(() => h.cards),
		memberScorecardQuery: () =>
			query(
				() => h.member,
				() => h.memberError
			),
		leaderboardRead: () => ({}),
		growthQuery: () => query(() => h.growth)
	};
});

type Board = { items: unknown[]; meta: unknown; hasNextPage?: boolean };
vi.mock('#lib/hooks/use-infinite-list.svelte.ts', () => ({
	createInfiniteList: () => ({
		...(h.board as Board),
		query: {
			data: h.board,
			isPending: false,
			isError: false,
			error: null,
			isFetching: false,
			fetchNextPage: h.more
		},
		isFetchingNextPage: false,
		searching: false,
		paused: false,
		truncated: false
	})
}));

import GrowthApp from '#lib/features/performance/components/GrowthApp.svelte';
import LeaderboardApp from '#lib/features/performance/components/LeaderboardApp.svelte';
import MemberDetail from '#lib/features/performance/components/MemberDetail.svelte';
import PerformanceApp from '#lib/features/performance/components/PerformanceApp.svelte';

let component: ReturnType<typeof mount> | undefined;
afterEach(() => {
	if (component) unmount(component);
	component = undefined;
	document.body.innerHTML = '';
	h.url = 'http://localhost/reports';
	h.state = {};
	h.memberError = null;
	h.held = true;
	h.goto.mockReset();
});

function show(Component: unknown, props: Record<string, unknown> = {}) {
	const target = document.body.appendChild(document.createElement('div'));
	component = mount(Component as never, { target, props });
	flushSync();
	return document.body.textContent ?? '';
}

const metrics = (over: Record<string, number> = {}) =>
	fake(ActivityMetrics, {
		calls: 10,
		orders_paise: 100_000,
		net_invoiced_paise: 200_000,
		collected_paise: 50_000,
		...over
	} as never);

describe('scorecards', () => {
	const performance = (over: Record<string, unknown> = {}) =>
		fake(Performance, {
			sales_paise: 200_000,
			sales_target_paise: 400_000,
			sales_achieved_bps: 5000,
			activity_targets: { calls: 20 },
			achieved: { calls: 10 },
			achieved_bps: { calls: 5000 },
			...over
		} as never);
	const node = (membership_id: string, name: string, left = false, over = {}) =>
		fake(ScorecardNode, {
			membership_id,
			name,
			depth: 0,
			left,
			own: metrics(),
			team: metrics(),
			team_performance: performance(over)
		} as never);
	const member = (over: Record<string, unknown> = {}) =>
		fake(MemberScorecard, {
			basis: 'billed',
			metrics: metrics(),
			own_performance: performance(),
			team_performance: performance(),
			series: {
				bucket: 'month',
				points: Array.from({ length: 10 }, (_, i) => ({
					start: `2026-${String(i + 1).padStart(2, '0')}-01`,
					calls: i,
					connected: 0,
					sales_paise: i * 100,
					net_invoiced_paise: 0,
					collected_paise: 0,
					orders: 0,
					leads_converted: 0
				}))
			},
			...over
		} as never);
	const detail = (over: Record<string, unknown> = {}) => ({
		id: 'a',
		node: node('a', 'Asha Rao'),
		hasTeam: true,
		query: {},
		rooted: false,
		onRoot: vi.fn(),
		...over
	});

	it('lists the team without leavers, each against its team target', () => {
		h.cards = fake(Scorecards, {
			basis: 'billed',
			target_months: { from: '2026-12', to: '2026-12' },
			nodes: [node('a', 'Asha Rao'), node('b', 'Gone Person', true)]
		} as never);
		const text = show(PerformanceApp);
		expect(text).toContain('Asha Rao');
		expect(text).not.toContain('Gone Person');
		expect(text).toContain('50%');
	});

	it('says no target, never 0%, when Go sends none', () => {
		h.cards = fake(Scorecards, {
			target_months: { from: '2026-12', to: '2026-12' },
			nodes: [
				node('a', 'Asha Rao', false, {
					sales_target_paise: undefined,
					sales_achieved_bps: undefined
				})
			]
		} as never);
		const text = show(PerformanceApp);
		expect(text).toContain('No target');
		expect(text).not.toContain('0%');
	});

	it('says targets need whole months, and places each member in the tree for screen readers', () => {
		h.cards = fake(Scorecards, {
			target_months: undefined,
			nodes: [node('a', 'Asha Rao'), { ...node('b', 'Bala Iyer'), depth: 1, reports_to: 'a' }]
		} as never);
		const text = show(PerformanceApp);
		expect(text).toContain('Targets apply to whole months');
		expect(text).not.toContain('No target ·');
		expect(text).not.toContain('50%');
		expect(text).toContain('Level 1');
		expect(text).toContain('Level 2, reports to Asha Rao');
	});

	it('says whose team alone is shown, with the way back', () => {
		h.state = { pane: { key: 'performance', id: 'a', depth: 1 } };
		h.cards = fake(Scorecards, {
			nodes: [node('a', 'Asha Rao'), { ...node('b', 'Bala Iyer'), depth: 1, reports_to: 'a' }]
		} as never);
		h.member = member();
		show(PerformanceApp);
		const button = (label: string) =>
			[...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
		button('Show this team only')!.click();
		flushSync();
		expect(document.body.textContent).toContain('Showing only the team of Asha Rao.');
		expect(button('Show the whole team')).toBeDefined();
	});

	it('names the compared period, dates the overdue count today and reads out a long trend', () => {
		h.member = member({
			compare_period: { from: '2026-11-01', to: '2026-11-30' },
			change_bps: fake(ActivityChanges, { calls: 1000 }),
			open_overdue_follow_ups: 3
		});
		const text = show(MemberDetail, detail());
		expect(text).toContain(`vs ${formatDate('2026-11-01')} to ${formatDate('2026-11-30')}`);
		expect(text).toContain('As of today');
		expect(document.querySelectorAll('ul.sr-only li').length).toBe(20);
		expect(text).toContain(`${formatDate('2026-10-01')}: 9`);
	});

	it('shows a member: figures, targets, trend and the way into their team', () => {
		const onRoot = vi.fn();
		h.member = member({ target_months: { from: '2026-12', to: '2026-12' } });
		const text = show(MemberDetail, detail({ onRoot }));
		expect(text).toContain('Billed sales trend');
		expect(document.querySelectorAll('[role="progressbar"], [role="meter"]').length).toBe(4);
		[...document.querySelectorAll('button')].at(-1)!.click();
		expect(onRoot).toHaveBeenCalledWith('a');
	});

	it('shows no targets for a period that is not whole months', () => {
		h.member = member({ target_months: undefined });
		show(MemberDetail, detail());
		expect(document.querySelector('[role="progressbar"], [role="meter"]')).toBeNull();
	});

	it('a rooted member outside the scope still has the way back', () => {
		const onRoot = vi.fn();
		h.member = undefined;
		h.memberError = new NotFoundError({ status: 404, title: 'x' } as never);
		show(MemberDetail, detail({ node: undefined, hasTeam: false, rooted: true, onRoot }));
		[...document.querySelectorAll('button')].at(-1)!.click();
		expect(onRoot).toHaveBeenCalledWith(null);
	});
});

describe('leaderboard', () => {
	const entry = (rank: number, membership_id: string) => ({
		rank,
		membership_id,
		name: `Person ${rank}`,
		value: 100 - rank
	});
	const board = (items: unknown[], meta: Record<string, unknown>) => ({
		items,
		meta: { basis: 'billed', me: null, total: items.length, can_view_entries: true, ...meta },
		hasNextPage: false
	});

	it('shows a podium, the rest ranked, the total, the own place and more on demand', () => {
		h.url = 'http://localhost/reports/leaderboard?metric=calls';
		h.board = {
			...board(
				[1, 2, 3, 4].map((r) => entry(r, r === 4 ? 'me' : `m${r}`)),
				{ total: 9, me: { rank: 4, of: 9, value: 96 } }
			),
			hasNextPage: true
		};
		const text = show(LeaderboardApp);
		expect(text).toContain('Person 4');
		expect(text).toContain('9 people');
		expect(document.querySelector('[data-testid="leaderboard-me"]')?.textContent).toContain('9');
		[...document.querySelectorAll('button')]
			.find((b) => b.textContent?.includes('Load more'))!
			.click();
		expect(h.more).toHaveBeenCalled();
	});

	it('with names hidden, says so instead of claiming nobody is ranked', () => {
		h.board = board([], { total: 12, can_view_entries: false });
		const text = show(LeaderboardApp);
		expect(text).toContain('12 people');
		expect(text).toContain('do not have permission');
		expect(document.querySelector('[data-testid="leaderboard-podium"]')).toBeNull();
	});
});

describe('growth', () => {
	const figures = (sales_paise: number) => fake(GrowthFigures, { sales_paise });
	const changes = (sales_paise: number | null) => fake(GrowthChanges, { sales_paise });
	const month = (m: string, sales: number) => ({ month: m, metrics: figures(sales) });
	const compared = {
		current: { from: '2026-05-01', to: '2026-05-26' },
		against: { from: '2026-04-01', to: '2026-04-26' },
		month_to_date: true
	};

	it('shows every month and the totals against the year before, naming what is compared', () => {
		h.url = 'http://localhost/reports/growth?fy=2026-27&compare=true';
		h.growth = fake(Growth, {
			basis: 'billed',
			financial_years: ['2025-26', '2026-27'],
			rows: [month('2026-04', 100_000), { ...month('2026-05', 200_000), through: '2026-05-26' }],
			compare_months: [month('2025-04', 50_000), month('2025-05', 60_000)],
			totals: figures(300_000),
			compare_totals: figures(110_000),
			period: { from: '2026-04-01', to: '2026-05-26' },
			compare_period: { from: '2025-04-01', to: '2025-05-26' },
			mom_compared: compared,
			yoy_compared: compared,
			mom_bps: changes(10_000),
			yoy_bps: changes(null)
		} as never);
		const text = show(GrowthApp);
		expect(text).toContain('2025-26');
		expect(text).toContain('Sales (billed)');
		expect(text).toContain(formatDate('2026-05-26'));
		expect(document.querySelectorAll('table').length).toBe(2);
	});

	it('shows only the months begun, each beside its month of the year before', () => {
		h.url = 'http://localhost/reports/growth?fy=2026-27&compare=true';
		h.growth = fake(Growth, {
			financial_years: ['2025-26', '2026-27'],
			rows: [month('2026-04', 100_000)],
			compare_months: [month('2025-04', 50_000)],
			period: { from: '2026-04-01', to: '2026-04-26' }
		} as never);
		show(GrowthApp);
		const months = [...document.querySelectorAll('table')][0]!.querySelectorAll('tbody tr');
		expect(months.length).toBe(1);
		expect(months[0]!.textContent).toContain(formatMoneyShort(100_000));
		expect(months[0]!.textContent).toContain(formatMoneyShort(50_000));
	});

	it('a year with no month begun says so and keeps the year picker', () => {
		h.url = 'http://localhost/reports/growth?fy=2027-28';
		h.growth = fake(Growth, {
			rows: [],
			period: undefined,
			financial_years: ['2026-27']
		} as never);
		const text = show(GrowthApp);
		expect(document.querySelector('table')).toBeNull();
		expect(text).toContain('Nothing is counted for this financial year yet.');
		expect(text).toContain('2026-27');
	});
});
