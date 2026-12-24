import { describe, expect, it } from 'vitest';
import {
	CHEQUES_LIST,
	CUSTOMERS_LIST,
	DUE_LIST,
	SLIPS_LIST
} from '#lib/features/payments/list-config.ts';
import {
	chequeListParams,
	customerAccountParams,
	depositSlipParams,
	receivableListParams
} from '#lib/features/payments/view-models.ts';

const values = (spec: typeof CHEQUES_LIST.sort, view = '') =>
	(typeof spec === 'function' ? spec(view, new URLSearchParams()) : spec).options.map(
		(o) => o.value
	);

describe('payments list configs', () => {
	it('offer the sorts Go offers, the default first', () => {
		expect(values(DUE_LIST.sort)).toEqual([
			'due:asc',
			'outstanding:desc',
			'outstanding:asc',
			'issued:desc'
		]);
		expect(values(CHEQUES_LIST.sort, 'to-deposit')).toEqual([
			'cheque_date:asc',
			'cheque_date:desc',
			'amount:desc'
		]);
		for (const view of ['bounced', 'cleared', 'returned', 'settled']) {
			expect(values(CHEQUES_LIST.sort, view)[0]).toBe('cheque_date:desc');
		}
		expect(values(SLIPS_LIST.sort)).toEqual(['date:desc']);
		expect(values(CUSTOMERS_LIST.sort)).toEqual(['oldest_due:asc', 'outstanding:desc']);
	});

	it('keep a saved view to what Go stores', () => {
		// the URL keys themselves are pinned in saved-views/list-configs.test.ts
		expect(DUE_LIST.saved?.page).toEqual(['owner', 'team']);
		expect(CUSTOMERS_LIST.saved?.page).toEqual(['owner', 'team']);
		// the cheques' bank is a typed name: no view holds it
		expect(CHEQUES_LIST.saved?.page).toBeUndefined();
		expect(DUE_LIST.key).toBe('orders.receivables');
		expect(CHEQUES_LIST.key).toBe('orders.cheques');
		expect(SLIPS_LIST.key).toBe('orders.deposit_slips');
		expect(CUSTOMERS_LIST.key).toBe('orders.customer_accounts');
	});
});

describe('payments list params', () => {
	it('receivables: issued range, outstanding range, cheque in hand, owner, team, sort', () => {
		expect(
			receivableListParams(
				{
					issued_from: '2026-04-01',
					issued_to: '2026-04-30',
					outstanding_min: '100',
					outstanding_max: '900',
					cheque_in_hand: 'true'
				},
				undefined,
				'INV/26-27/4',
				{ owner: ['m1'], team: 't1' },
				'issued:desc'
			)
		).toMatchObject({
			issued_from: '2026-04-01',
			issued_to: '2026-04-30',
			outstanding_min: 100,
			outstanding_max: 900,
			cheque_in_hand: true,
			number: 'INV/26-27/4',
			customer: undefined,
			owner: ['m1'],
			team: 't1',
			sort: 'issued:desc'
		});
	});

	it('cheques: date range, amount, bank; digits are a cheque number, words a customer', () => {
		const filters = { cheque_from: '2026-04-01', cheque_to: '2026-04-02', amount_min: '500' };
		expect(
			chequeListParams(
				'to-deposit',
				undefined,
				'004512',
				filters,
				{ bank: ' HDFC ' },
				'amount:desc'
			)
		).toMatchObject({
			view: 'to_deposit',
			cheque_from: '2026-04-01',
			cheque_to: '2026-04-02',
			amount_min: 500,
			bank: 'HDFC',
			number: '004512',
			customer: undefined,
			sort: 'amount:desc'
		});
		expect(chequeListParams('stale', undefined, 'shah')).toMatchObject({
			customer: 'shah',
			number: undefined
		});
	});

	it('deposit slips: accounts, states, the day range and the slip number', () => {
		expect(
			depositSlipParams(
				{
					bank_account: ['b1', 'b2'],
					state: ['draft', 'bogus'],
					date_from: '2026-04-01',
					date_to: '2026-04-30'
				},
				' DS-12 ',
				'date:desc'
			)
		).toEqual({
			bank_account: ['b1', 'b2'],
			state: ['draft'],
			date_from: '2026-04-01',
			date_to: '2026-04-30',
			number: 'DS-12',
			sort: 'date:desc'
		});
	});

	it('customers: hold, limit, overdue, owner and one of name, phone or GSTIN', () => {
		expect(
			customerAccountParams(
				{ hold: 'on', over_limit: 'true', has_overdue: 'false' },
				'+91 98765 43210',
				{ owner: ['m1'] },
				'oldest_due:asc'
			)
		).toMatchObject({
			hold: 'on',
			over_limit: true,
			has_overdue: false,
			owner: ['m1'],
			phone: '+919876543210',
			sort: 'oldest_due:asc'
		});
		const gstin = customerAccountParams({}, '27aapfu0939f1zv');
		expect(gstin.gstin).toBe('27AAPFU0939F1ZV');
		expect(gstin.customer).toBeUndefined();
		const name = customerAccountParams({}, 'shah');
		expect([name.customer, name.phone, name.gstin]).toEqual(['shah', undefined, undefined]);
	});
});
