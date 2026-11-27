/**
 * Which Home a person gets, which cards it lists for them, and the small rules around it. The Home is a layout
 * choice; a card still needs the permission AND the data (Go leaves out what a role may not see).
 */
import { describe, expect, it } from 'vitest';
import {
	ACCOUNTS_EXECUTIVE,
	NO_PERMISSIONS,
	OFFICE_EXECUTIVE,
	OWNER,
	SALES_EXECUTIVE,
	SALES_MANAGER,
	SUPER_USER,
	caps
} from '../../../support/go-personas.ts';
import { homeKindFor, homeSummary } from '../../../support/home-fixtures.ts';
import { P } from '#lib/features/auth/permissions.ts';
import { HOME_LAYOUT, homeVariantOf, visibleSlots } from '#lib/features/home/home-layout.ts';
import { dayPeriodOf, hasWorld, stoneCounts } from '#lib/features/home/view-models.ts';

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
	it('draws a card only when the caller may see it AND Go sent it', () => {
		const summary = homeSummary('owner');
		const keys = visibleSlots('owner', summary.widgets, OWNER).map((s) => s.key);
		expect(keys).toEqual(HOME_LAYOUT.owner.map((s) => s.key));
	});

	it('leaves a card out when Go did not send it (the role may not see it)', () => {
		const summary = homeSummary('owner', ['payments_age', 'approvals']);
		const keys = visibleSlots('owner', summary.widgets, OWNER).map((s) => s.key);
		expect(keys).not.toContain('payments_age');
		expect(keys).not.toContain('approvals');
		expect(keys).toContain('campus');
	});

	it('leaves a card out when the caller lacks its permission, even if the answer carried it', () => {
		const summary = homeSummary('owner');
		const noMoney = caps([P.ordersOrdersRead, P.crmLeadsRead, P.inventoryStockRead]);
		const keys = visibleSlots('owner', summary.widgets, noMoney).map((s) => s.key);
		expect(keys).toContain('campus');
		expect(keys).toContain('today');
		expect(keys).not.toContain('payments_age'); // orders.payments.read
		expect(keys).not.toContain('sales_target'); // orders.orders.read_all
		expect(keys).not.toContain('approvals'); // identity.roles.approve
	});

	it('draws nothing for a caller with no permissions', () => {
		const summary = homeSummary('office');
		expect(visibleSlots('office', summary.widgets, NO_PERMISSIONS)).toEqual([]);
	});

	it('lists the rep cards in order and the accounts cards in order', () => {
		expect(
			visibleSlots('rep', homeSummary('rep').widgets, SALES_EXECUTIVE).map((s) => s.key)
		).toEqual(['route', 'next_visit', 'follow_ups', 'target', 'my_orders']);
		expect(
			visibleSlots('accounts', homeSummary('accounts').widgets, ACCOUNTS_EXECUTIVE).map(
				(s) => s.key
			)
		).toEqual(['payments_age', 'collections', 'today', 'invoices_to_raise', 'payment_reminders']);
	});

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
	it('offers the choice to every Home that has a world', () => {
		expect(hasWorld('owner')).toBe(true);
		expect(hasWorld('office')).toBe(true);
		expect(hasWorld('rep')).toBe(true);
		expect(hasWorld('accounts')).toBe(false);
	});
});
