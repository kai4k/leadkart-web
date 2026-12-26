/** Scorecards, leaderboard and growth, mounted over stubbed reads: what each shows, and what a filter writes. */
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fake } from '../../../support/fake/vitest.ts';
import { NotFoundError } from '#lib/api/errors.ts';
import {
	ActivityMetrics,
	Growth,
	Leaderboard,
	MemberScorecard,
	ScorecardNode,
	Scorecards
} from '#lib/api/generated/contract/analytics.ts';

const h = vi.hoisted(() => ({
	url: 'http://localhost/reports',
	state: {} as Record<string, unknown>,
	cards: undefined as unknown,
	member: undefined as unknown,
	memberError: null as unknown,
	board: undefined as unknown,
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
		leaderboardQuery: () => query(() => h.board),
		growthQuery: () => query(() => h.growth)
	};
});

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
	const node = (membership_id: string, name: string, left = false) =>
		fake(ScorecardNode, {
			membership_id,
			name,
			depth: 0,
			left,
			sales_target_paise: 400_000,
			own: metrics(),
			team: metrics(),
			spark: [1, 2, 3]
		} as never);

	it('lists the team without leavers, each against its target', () => {
		h.cards = fake(Scorecards, {
			basis: 'invoiced',
			nodes: [node('a', 'Asha Rao'), node('b', 'Gone Person', true)]
		} as never);
		const text = show(PerformanceApp);
		expect(text).toContain('Asha Rao');
		expect(text).not.toContain('Gone Person');
		expect(text).toContain('50');
	});

	it('shows a member: figures, targets, trend and the way into their team', () => {
		const onRoot = vi.fn();
		h.member = fake(MemberScorecard, {
			basis: 'invoiced',
			metrics: metrics(),
			compare: metrics({ calls: 5 }),
			sales_target_paise: 400_000,
			activity_targets: { calls: 20 },
			achieved_bps: { calls: 5000 },
			series: {
				bucket: 'month',
				points: Array.from({ length: 10 }, (_, i) => ({
					start: `2026-${String(i + 1).padStart(2, '0')}-01`,
					calls: i,
					connected: 0,
					net_invoiced_paise: i * 100,
					collected_paise: 0,
					orders: 0,
					leads_converted: 0
				}))
			}
		} as never);
		const text = show(MemberDetail, {
			id: 'a',
			node: node('a', 'Asha Rao'),
			hasTeam: true,
			query: {},
			rooted: false,
			onRoot
		});
		expect(text).toContain('Invoiced sales trend');
		const last = [...document.querySelectorAll('button')].at(-1)!;
		last.click();
		expect(onRoot).toHaveBeenCalledWith('a');
	});

	it('says so when the member is outside the scope', () => {
		h.member = undefined;
		h.memberError = new NotFoundError({ status: 404, title: 'x' } as never);
		show(MemberDetail, {
			id: 'a',
			node: undefined,
			hasTeam: false,
			query: {},
			rooted: true,
			onRoot: vi.fn()
		});
		expect(document.querySelector('[data-testid="performance-detail"]')).not.toBeNull();
	});
});

describe('leaderboard', () => {
	const entry = (rank: number, membership_id: string) => ({
		rank,
		membership_id,
		name: `Person ${rank}`,
		value: 100 - rank
	});

	it('shows a podium, the rest ranked and the own place', () => {
		h.board = fake(Leaderboard, {
			metric: 'calls',
			entries: [1, 2, 3, 4].map((r) => entry(r, r === 4 ? 'me' : `m${r}`)),
			me: { rank: 4, of: 9, value: 96 }
		} as never);
		const text = show(LeaderboardApp);
		expect(text).toContain('Person 4');
		expect(document.querySelector('[data-testid="leaderboard-me"]')?.textContent).toContain('9');
	});

	it('without names, only the own place; with neither, the empty line', () => {
		h.held = false;
		h.board = fake(Leaderboard, { metric: 'sales', entries: [], me: null } as never);
		show(LeaderboardApp);
		expect(document.querySelector('[data-testid="leaderboard-podium"]')).toBeNull();
		expect(document.querySelector('[data-testid="leaderboard-me"]')).toBeNull();
	});
});

describe('growth', () => {
	const month = (m: string, net: number) => ({ month: m, metrics: { net_paise: net } });

	it('shows the latest month, every month and the totals, against the year before', () => {
		h.url = 'http://localhost/reports/growth?fy=2026-27&compare=true';
		h.growth = fake(Growth, {
			rows: [month('2026-04', 100_000), month('2026-05', 200_000)],
			compare_months: [month('2025-04', 50_000), month('2025-05', 60_000)],
			totals: { net_paise: 300_000 },
			compare_totals: { net_paise: 110_000 },
			mom_bps: { net_paise: 10_000 },
			yoy_bps: { net_paise: null }
		} as never);
		const text = show(GrowthApp);
		expect(text).toContain('2025-26');
		expect(document.querySelectorAll('table').length).toBe(2);
	});

	it('an empty year says so', () => {
		h.growth = fake(Growth, { rows: [] } as never);
		show(GrowthApp);
		expect(document.querySelector('table')).toBeNull();
	});
});
