/**
 * Which Home a person gets, which cards it lists for them, and the small rules around it. The Home is a layout
 * choice; a card is drawn when Go sent it (Go leaves out what a role may not see).
 */
import { describe, expect, it } from 'vitest';
import {
	ACCOUNTS_EXECUTIVE,
	NO_PERMISSIONS,
	OFFICE_EXECUTIVE,
	OWNER,
	SALES_EXECUTIVE,
	SALES_MANAGER,
	SUPER_USER
} from '../../../support/go-personas.ts';
import { homeKindFor, homeSummary } from '../../../support/home-fixtures.ts';
import {
	HOME_LAYOUT,
	hasWorld,
	homeVariantOf,
	visibleSlots,
	WEB_CARDS,
	WORLD_KEYS
} from '#lib/features/home/home-layout.ts';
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

describe('visibleSlots', () => {
	it('draws every card Go sent, in the layout order', () => {
		const summary = homeSummary('owner');
		const keys = visibleSlots('owner', summary.widgets).map((s) => s.key);
		expect(keys).toEqual(HOME_LAYOUT.owner.map((s) => s.key));
	});

	it('leaves a card out when Go did not send it (the role may not see it)', () => {
		const summary = homeSummary('owner', ['payments_age', 'approvals']);
		const keys = visibleSlots('owner', summary.widgets).map((s) => s.key);
		expect(keys).not.toContain('payments_age');
		expect(keys).not.toContain('approvals');
		expect(keys).toContain('campus');
	});

	it('keeps no second copy of Go’s gates: a campus Go sent to a dispatch-only owner is drawn', () => {
		// Go sends the owner campus for any of leads/orders/stock/dispatch/users.view/payments (compose.go); the web
		// used to require a subset and hid what Go had sent.
		const summary = homeSummary('owner', [
			'today',
			'payments_age',
			'approvals',
			'top_products',
			'team_performance',
			'orders_month',
			'recent_activity'
		]);
		expect(visibleSlots('owner', summary.widgets).map((s) => s.key)).toEqual(['campus']);
	});

	it('draws nothing when Go sent no widget (a member who may see none)', () => {
		expect(visibleSlots('office', {})).toEqual([]);
	});

	it('draws the rep’s reminders whatever the summary holds: the web reads them itself (`?responsible=me`)', () => {
		expect(visibleSlots('rep', {}).map((s) => s.key)).toEqual(['my_reminders']);
		expect(WEB_CARDS.has('my_reminders')).toBe(true);
	});

	it('lists the rep cards in order and the accounts cards in order', () => {
		expect(visibleSlots('rep', homeSummary('rep').widgets).map((s) => s.key)).toEqual([
			'next_visit',
			'follow_ups',
			'my_reminders',
			'my_orders'
		]);
		expect(visibleSlots('accounts', homeSummary('accounts').widgets).map((s) => s.key)).toEqual([
			'payments_age',
			'collections',
			'today',
			'invoices_to_raise',
			'payment_reminders'
		]);
	});

	/**
	 * The grid's own placement (CSS `grid-auto-flow: dense`, 12 columns): each card takes the first free place, row by
	 * row, that holds its columns and its rows. Returns the rows used and the cells left empty inside them.
	 */
	function pack(slots: readonly { span: number; rows?: number }[]) {
		const taken: boolean[][] = [];
		const free = (r: number, c: number) => !taken[r]?.[c];
		for (const slot of slots) {
			const rows = slot.rows ?? 1;
			let placed = false;
			for (let r = 0; !placed; r++) {
				for (let c = 0; c + slot.span <= 12 && !placed; c++) {
					let fits = true;
					for (let dr = 0; dr < rows && fits; dr++)
						for (let dc = 0; dc < slot.span && fits; dc++) fits = free(r + dr, c + dc);
					if (!fits) continue;
					for (let dr = 0; dr < rows; dr++) {
						taken[r + dr] ??= [];
						for (let dc = 0; dc < slot.span; dc++) taken[r + dr]![c + dc] = true;
					}
					placed = true;
				}
			}
		}
		const holes = taken.reduce((n, row) => n + 12 - row.filter(Boolean).length, 0);
		return { rows: taken.length, holes };
	}

	it.each(Object.entries(HOME_LAYOUT))(
		'packs the %s Home into whole rows of 12, with no hole, in both views',
		(_kind, slots) => {
			expect(pack(slots).holes, 'the world view leaves a hole').toBe(0);
			expect(
				pack(slots.filter((s) => !WORLD_KEYS.has(s.key))).holes,
				'the widgets view leaves a hole'
			).toBe(0);
		}
	);

	// Screen fit (owner rule): the rows share the screen's height, so every row a Home adds makes each card shorter.
	// The owner's eight cards take three rows with the campus; every other Home, and every widgets view, takes two.
	it.each([
		['owner', 3, 2],
		['office', 2, 1],
		['rep', 1, 1],
		['accounts', 2, 2]
	] as const)('gives the %s Home %i rows with its world and %i without', (kind, world, widgets) => {
		const slots = HOME_LAYOUT[kind];
		expect(pack(slots).rows).toBe(world);
		expect(pack(slots.filter((s) => !WORLD_KEYS.has(s.key))).rows).toBe(widgets);
	});

	it('keeps every span within the 12 columns and every card one or two rows tall', () => {
		for (const slots of Object.values(HOME_LAYOUT)) {
			for (const slot of slots) {
				expect(slot.span).toBeGreaterThanOrEqual(1);
				expect(slot.span).toBeLessThanOrEqual(12);
				expect([1, 2]).toContain(slot.rows ?? 1);
			}
		}
	});

	it('gives the world card two rows, so the drawing has room beside the cards', () => {
		for (const slots of Object.values(HOME_LAYOUT))
			for (const slot of slots.filter((s) => WORLD_KEYS.has(s.key))) expect(slot.rows).toBe(2);
	});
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
