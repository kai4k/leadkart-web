/**
 * The Payments > Customers list (RCV-I12): the customers who owe or have an account set, from Go's paged
 * `/orders/customer-accounts`; a row says what is owed and how late, and the section is part of the app's nav.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { listCustomerAccounts } from '#lib/features/orders/api.ts';
import {
	chequeListParams,
	customerRow,
	customerStanding,
	isChequeView
} from '#lib/features/payments/view-models.ts';
import { PAYMENT_VIEWS } from '#lib/features/payments/views.ts';
import { fakeCustomerAccountRow } from '../../../support/fake/vitest.ts';

afterEach(() => vi.unstubAllGlobals());

describe('the Customers section', () => {
	it('is a view of the app after Due, and not a cheque list', () => {
		expect(PAYMENT_VIEWS.slice(0, 2).map((v) => v.view)).toEqual(['due', 'customers']);
		expect(PAYMENT_VIEWS[1]!.label).toBe('Customers');
		expect(isChequeView('customers')).toBe(false);
		expect(chequeListParams('customers', undefined, '').view).toBeUndefined();
	});

	it('reads Go’s keyset page (cursor, no filters)', async () => {
		const f = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ items: [], sort: 'created:desc', has_more: false }), {
				headers: { 'content-type': 'application/json' }
			})
		);
		vi.stubGlobal('fetch', f);
		const page = await listCustomerAccounts({ cursor: 'abc_-' });
		const url = new URL(String(f.mock.calls[0]![0]), 'http://x');
		expect(url.pathname).toBe('/api/v1/orders/customer-accounts');
		expect(url.searchParams.get('cursor')).toBe('abc_-');
		expect(page).toEqual({
			items: [],
			has_more: false,
			next_cursor: undefined,
			meta: { sort: 'created:desc' }
		});
	});
});

describe('a customer row', () => {
	it('is red only for what is overdue, amber for a hold, quiet for what is owed or settled', () => {
		const none = { overdue_paise: 0, outstanding_paise: 0, hold: 'auto' } as const;
		expect(customerStanding({ ...none, overdue_paise: 500, outstanding_paise: 500 })).toEqual({
			label: 'Overdue',
			variant: 'danger'
		});
		expect(customerStanding({ ...none, hold: 'on' }).variant).toBe('warning');
		expect(customerStanding({ ...none, outstanding_paise: 900 })).toEqual({
			label: 'Owes',
			variant: 'info'
		});
		expect(customerStanding(none)).toEqual({ label: 'Nothing owed', variant: 'neutral' });
	});

	it('names the customer, what is owed, how late, and the terms they buy on', () => {
		const late = customerRow(
			fakeCustomerAccountRow({
				customer_lead_id: '00000000-0000-4000-8000-000000000001',
				customer_name: 'Gupta Pharma, Indore',
				outstanding_paise: 250_000,
				overdue_paise: 100_000,
				oldest_due_on: '2026-11-01',
				effective_terms_days: 30,
				hold: 'auto'
			})
		);
		expect(late).toMatchObject({
			id: '00000000-0000-4000-8000-000000000001',
			title: 'Gupta Pharma, Indore',
			meta: '30-day terms',
			amount_paise: 250_000,
			status: { label: 'Overdue' }
		});
		expect(late.sub).toContain('₹1,000.00 overdue since');
	});

	it('says nothing owed for an account set with no debt, and "Customer" for a lead without a name', () => {
		const set = customerRow(
			fakeCustomerAccountRow({
				customer_name: '',
				outstanding_paise: 0,
				overdue_paise: 0,
				oldest_due_on: null,
				hold: 'off'
			})
		);
		expect(set.title).toBe('Customer');
		expect(set.sub).toBe('Nothing owed');
		const owes = customerRow(
			fakeCustomerAccountRow({
				outstanding_paise: 5_000,
				overdue_paise: 0,
				oldest_due_on: '2026-12-10',
				hold: 'auto'
			})
		);
		expect(owes.sub).toContain('Next due');
	});
});
