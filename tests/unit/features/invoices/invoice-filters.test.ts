/**
 * The invoices list's filters: what the URL holds, what the search box asks by the shape of what was typed, and the
 * query Go gets. A value Go would answer with a 400 is read as absent, never sent.
 */
import { describe, expect, it } from 'vitest';
import {
	fromSearchParams,
	INVOICE_NUMBER_MAX,
	INVOICE_SEARCH_HINT,
	INVOICE_SORT,
	invoiceSearch,
	toQuery
} from '#lib/features/invoices/invoice-filters.ts';

const params = (query: Record<string, string> = {}) => new URLSearchParams(query);

describe('what the URL holds', () => {
	it('reads the status, the issued range and the sort back, and writes them out again', () => {
		const url = params({
			status: 'overdue',
			issued_from: '2026-12-01',
			issued_to: '2026-12-19',
			sort: 'issued_at:asc'
		});
		const filters = fromSearchParams(url);
		expect(filters).toEqual({
			issued: { from: '2026-12-01', to: '2026-12-19' },
			status: 'overdue',
			sort: 'issued_at:asc'
		});
		expect(toQuery(filters)).toEqual({
			issued_from: '2026-12-01',
			issued_to: '2026-12-19',
			status: 'overdue',
			sort: 'issued_at:asc'
		});
	});

	it('an empty URL is Go’s own default sort, and no filters at all', () => {
		expect(fromSearchParams(params())).toEqual({ sort: 'issued_at:desc' });
		expect(toQuery({ sort: 'issued_at:desc' })).toEqual({ sort: 'issued_at:desc' });
	});

	it('a hand-edited value Go would refuse is read as absent: a bogus status, a day that is no day, an unknown sort', () => {
		expect(
			fromSearchParams(
				params({ status: 'bogus', issued_from: '2026-02-30', issued_to: 'notadate', sort: 'nope' })
			)
		).toEqual({ sort: 'issued_at:desc' });
	});

	it('one end of the issued range is enough, and a range that ends before it starts sends neither', () => {
		expect(fromSearchParams(params({ issued_to: '2026-12-19' }))).toEqual({
			issued: { from: undefined, to: '2026-12-19' },
			sort: 'issued_at:desc'
		});
		expect(toQuery({ issued: { to: '2026-12-19' }, sort: 'issued_at:desc' })).toEqual({
			issued_to: '2026-12-19',
			sort: 'issued_at:desc'
		});
		expect(
			toQuery({ issued: { from: '2026-12-19', to: '2026-12-01' }, sort: 'issued_at:desc' })
		).toEqual({ sort: 'issued_at:desc' });
	});

	it('a longer invoice number is still a number, and a longer-than-Go-takes one is not', () => {
		const twenty = 'INV-2026-01234567890';
		expect(twenty).toHaveLength(INVOICE_NUMBER_MAX);
		expect(invoiceSearch(twenty)).toEqual({ number: twenty });
		expect(invoiceSearch(`${twenty}9`).number).toBeUndefined();
	});
});

describe('the search box routes by shape', () => {
	it('a document number is the number; other text is the customer, from three characters', () => {
		expect(invoiceSearch('  INV-2041 ')).toEqual({ number: 'INV-2041' });
		expect(invoiceSearch('2041')).toEqual({ number: '2041' });
		expect(invoiceSearch('  Gupta  ')).toEqual({ customer: 'Gupta' });
		expect(invoiceSearch('Gu')).toEqual({});
		expect(invoiceSearch('   ')).toEqual({});
	});

	it('Go refuses a number and a customer together, so the number is the one asked', () => {
		expect(toQuery({ number: 'INV-2041', customer: 'Gupta', sort: 'issued_at:desc' })).toEqual({
			number: 'INV-2041',
			sort: 'issued_at:desc'
		});
		expect(
			toQuery({ customer: 'Gupta', number: 'no digits here', sort: 'issued_at:desc' })
		).toEqual({ customer: 'Gupta', sort: 'issued_at:desc' });
	});
});

describe('the sorts Go offers', () => {
	it('exactly two, newest first being Go’s default', () => {
		expect(INVOICE_SORT.options).toEqual([
			{ value: 'issued_at:desc', label: 'Newest first' },
			{ value: 'issued_at:asc', label: 'Oldest first' }
		]);
		expect(INVOICE_SEARCH_HINT).toContain('number');
	});
});
