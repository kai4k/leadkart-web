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
	visibleSlots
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

	it('lists the rep cards in order and the accounts cards in order', () => {
		expect(visibleSlots('rep', homeSummary('rep').widgets).map((s) => s.key)).toEqual([
			'next_visit',
			'follow_ups',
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

	it.each(Object.entries(HOME_LAYOUT))(
		'fills every row of the %s Home: the spans pack into whole rows of 12, no hole',
		(_kind, slots) => {
			let row = 0;
			for (const slot of slots) {
				expect(row + slot.span, `${slot.key} overflows its row`).toBeLessThanOrEqual(12);
				row = (row + slot.span) % 12;
			}
			expect(row, 'a row is left short').toBe(0);
		}
	);

	it('keeps every span within the 12 columns', () => {
		for (const slots of Object.values(HOME_LAYOUT)) {
			for (const slot of slots) {
				expect(slot.span).toBeGreaterThanOrEqual(1);
				expect(slot.span).toBeLessThanOrEqual(12);
			}
		}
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
