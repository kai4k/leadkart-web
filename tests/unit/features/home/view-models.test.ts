/**
 * Which Home a person gets, which cards it lists for them, and the small rules around it. The Home is a layout
 * choice; a card is drawn when Go sent it (Go leaves out what a role may not see).
 */
import { describe, expect, it } from 'vitest';
import { P } from '#lib/features/auth/permissions.ts';
import {
	ACCOUNTS_EXECUTIVE,
	caps,
	NO_PERMISSIONS,
	OFFICE_EXECUTIVE,
	OWNER,
	SALES_EXECUTIVE,
	SALES_MANAGER,
	SUPER_USER
} from '../../../support/go-personas.ts';
import { homeKindFor, homeSummary } from '../../../support/home-fixtures.ts';
import {
	boardCards,
	HOME_BOARDS,
	hasWorld,
	homeVariantOf,
	visibleBoard,
	WEB_CARDS,
	webCardsFor,
	type WebCardKey
} from '#lib/features/home/home-layout.ts';
import type { HomeKind, HomeWidgets } from '#lib/features/home/schemas.ts';
import { dayPeriodOf, stoneCounts } from '#lib/features/home/view-models.ts';

describe('homeVariantOf', () => {
	it('gives LeadKart staff the staff Home', () => {
		expect(homeVariantOf(SUPER_USER)).toBe('platform');
	});
	it('gives the owner and the administrators the owner Home', () => {
		expect(homeVariantOf(OWNER)).toBe('owner');
	});
	it('gives anyone who works leads the rep Home, a sales manager included', () => {
		expect(homeVariantOf(SALES_EXECUTIVE)).toBe('rep');
		expect(homeVariantOf(SALES_MANAGER)).toBe('rep');
	});
	it('gives accounts the accounts Home', () => {
		expect(homeVariantOf(ACCOUNTS_EXECUTIVE)).toBe('accounts');
	});
	it('gives the dispatch desk, and anyone left, the office Home', () => {
		expect(homeVariantOf(OFFICE_EXECUTIVE)).toBe('office');
		expect(homeVariantOf(NO_PERMISSIONS)).toBe('office');
		expect(homeVariantOf(undefined)).toBe('office');
	});
	it('agrees with the e2e fixtures’ own choice of Home, persona by persona (they cannot import this module)', () => {
		for (const persona of [
			SUPER_USER,
			OWNER,
			SALES_EXECUTIVE,
			SALES_MANAGER,
			ACCOUNTS_EXECUTIVE,
			OFFICE_EXECUTIVE,
			NO_PERMISSIONS,
			undefined
		])
			expect(homeKindFor(persona)).toBe(homeVariantOf(persona));
	});
});

const keysOf = (
	kind: HomeKind,
	widgets: HomeWidgets,
	withWorld = true,
	web: ReadonlySet<WebCardKey> = WEB_CARDS
) => boardCards(visibleBoard(kind, widgets, withWorld, web)).map((s) => s.key);

describe('visibleBoard', () => {
	it('draws every card the board holds and Go sent, the web’s own too: the world, then lane by lane', () => {
		expect(keysOf('owner', homeSummary('owner').widgets)).toEqual([
			'campus',
			'today',
			'workday',
			'approvals',
			'payments_age',
			'sales_target',
			'orders_month',
			'purchase',
			'data_completeness',
			'top_products',
			'team_performance',
			'recent_activity'
		]);
	});

	it('draws "Complete your data" for whoever may read the company-wide counts (Go: home.data_completeness.view)', () => {
		// tenant.admin implies it: the Company Owner, the Administrator, the Office Administrator
		expect(webCardsFor(OWNER).has('data_completeness')).toBe(true);
		expect(webCardsFor(caps([P.homeDataCompletenessView])).has('data_completeness')).toBe(true);
		// a team- or own-scope role is refused by Go: no card, never an error card
		expect(webCardsFor(SALES_MANAGER).has('data_completeness')).toBe(false);
		expect(webCardsFor(null).has('data_completeness')).toBe(false);
	});

	it('draws a web card only where its own read is open (the Purchase card: any purchase read)', () => {
		const owner = homeSummary('owner').widgets;
		expect(
			boardCards(visibleBoard('owner', owner, true, webCardsFor(caps([P.crmLeadsRead])))).map(
				(s) => s.key
			)
		).not.toContain('purchase');
		expect(webCardsFor(caps([P.purchaseBillsRead])).has('purchase')).toBe(true);
		// tenant.admin implies every company read
		expect(webCardsFor(OWNER).has('purchase')).toBe(true);
		expect(webCardsFor(null).has('purchase')).toBe(false);
	});

	it('leaves a card out when Go did not send it (the role may not see it)', () => {
		const keys = keysOf('owner', homeSummary('owner', ['payments_age', 'approvals']).widgets);
		expect(keys).not.toContain('payments_age');
		expect(keys).not.toContain('approvals');
		expect(keys).toContain('campus');
	});

	it('leaves the world out in the widgets view and keeps every lane', () => {
		const board = visibleBoard('owner', homeSummary('owner').widgets, false);
		expect(board.world).toBeUndefined();
		expect(board.lanes.map((lane) => lane.map((s) => s.key))).toEqual([
			['today', 'workday', 'approvals'],
			['payments_age', 'sales_target', 'orders_month'],
			['purchase', 'data_completeness', 'top_products'],
			['team_performance', 'recent_activity']
		]);
	});

	it('keeps no second copy of Go’s gates: a campus Go sent to a dispatch-only owner is drawn', () => {
		// Go sends the owner campus for any of leads/orders/stock/dispatch/users.view/payments (compose.go); the web
		// used to require a subset and hid what Go had sent.
		const summary = homeSummary('owner', [
			'today',
			'workday',
			'payments_age',
			'approvals',
			'sales_target',
			'top_products',
			'team_performance',
			'orders_month',
			'recent_activity'
		]);
		const dispatchOnly = webCardsFor(caps([P.dispatchRead]));
		expect(keysOf('owner', summary.widgets, true, dispatchOnly)).toEqual(['campus']);
	});

	it('draws nothing when Go sent no widget (a member who may see none)', () => {
		expect(keysOf('office', {}, true, webCardsFor(caps([])))).toEqual([]);
	});

	it('draws the rep’s reminders whatever the summary holds: the web reads them itself (`?responsible=me`)', () => {
		expect(keysOf('rep', {}, true, webCardsFor(caps([P.crmLeadsRead])))).toEqual(['my_reminders']);
		expect(WEB_CARDS.has('my_reminders')).toBe(true);
	});

	it('puts the rep’s next stop and reminders first, and what accounts is owed first', () => {
		expect(keysOf('rep', homeSummary('rep').widgets)).toEqual([
			'next_visit',
			'workday',
			'today',
			'my_reminders',
			'follow_ups',
			'target',
			'my_orders'
		]);
		expect(keysOf('accounts', homeSummary('accounts').widgets)).toEqual([
			'payments_age',
			'cheques',
			'payment_reminders',
			'workday',
			'today',
			'collections',
			'invoices_to_raise',
			'purchase'
		]);
	});

	it('marks the first-screen cards (the owner: the campus, Today, payments due)', () => {
		const board = visibleBoard('owner', homeSummary('owner').widgets);
		expect(
			boardCards(board)
				.filter((s) => s.firstScreen)
				.map((s) => s.key)
		).toEqual(['campus', 'today', 'payments_age']);
	});

	it.each(Object.entries(HOME_BOARDS))(
		'lays the %s Home out as at most four lanes, every card once, the first screen its world and lane tops',
		(_kind, board) => {
			expect(board.lanes.length).toBeLessThanOrEqual(4);
			const keys = [...(board.world ? [board.world] : []), ...board.lanes.flat()].map((s) => s.key);
			expect(new Set(keys).size).toBe(keys.length);
			// the first screen is the world and the cards on top of the lanes beside it (or of all four with no world)
			const tops = board.lanes
				.slice(0, board.world ? 2 : 4)
				.map((lane) => lane[0]?.key)
				.filter(Boolean);
			expect(board.first).toEqual([...(board.world ? [board.world.key] : []), ...tops]);
		}
	);
});

describe('stoneCounts', () => {
	it('groups Go order states into the five stones, in journey order', () => {
		const orders = homeSummary('owner').widgets.orders_month!;
		expect(stoneCounts(orders.by_state)).toEqual([
			{ id: 'quote', count: 18 },
			{ id: 'pack', count: 7 },
			{ id: 'invoice', count: 11 },
			{ id: 'send', count: 5 },
			{ id: 'sent', count: 46 }
		]);
	});
	it('counts an order being dispatched with the invoiced ones, so the stones add up to the total', () => {
		const byState = [
			{ state: 'confirmed', count: 4 },
			{ state: 'invoiced', count: 3 },
			{ state: 'dispatching', count: 2 },
			{ state: 'dispatched', count: 5 }
		];
		const stones = stoneCounts(byState);
		expect(stones.find((s) => s.id === 'send')?.count).toBe(5);
		expect(stones.reduce((sum, s) => sum + s.count, 0)).toBe(
			byState.reduce((sum, s) => sum + s.count, 0)
		);
	});
	it('adds the states of one stone and ignores a state it does not know', () => {
		expect(
			stoneCounts([
				{ state: 'quotation_draft', count: 2 },
				{ state: 'quotation_approved', count: 3 },
				{ state: 'mystery', count: 9 }
			])[0]
		).toEqual({ id: 'quote', count: 5 });
	});
});

describe('the greeting and the choice of view', () => {
	it('names the part of the day', () => {
		expect(dayPeriodOf(0)).toBe('morning');
		expect(dayPeriodOf(11)).toBe('morning');
		expect(dayPeriodOf(12)).toBe('afternoon');
		expect(dayPeriodOf(16)).toBe('afternoon');
		expect(dayPeriodOf(17)).toBe('evening');
		expect(dayPeriodOf(23)).toBe('evening');
	});
	it('offers the choice only to a Home whose layout has a world card (the campus)', () => {
		expect(hasWorld('owner')).toBe(true);
		expect(hasWorld('office')).toBe(true);
		// the rep's world was the route, which Go cannot build (no geo data): the switch would change nothing
		expect(hasWorld('rep')).toBe(false);
		expect(hasWorld('accounts')).toBe(false);
	});
});
