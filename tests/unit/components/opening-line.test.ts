/**
 * An opening balance's header line (review M-3): the old books' number when there is one, and what happened on its
 * date: a bill was billed, a difference stood, an on-account entry was received (a customer's) or paid (a supplier's).
 */
import { describe, expect, it } from 'vitest';
import { openingLine } from '#lib/components/feedback/opening-words.ts';
import { formatDate } from '#lib/utils/format.ts';

const on = formatDate('2026-03-31');

describe('openingLine', () => {
	it('a bill with its number', () => {
		expect(
			openingLine({ kind: 'bill', number: 'INV-77', bill_date: '2026-03-31' }, 'received')
		).toBe(`INV-77 · from the old books, billed ${on}`);
	});
	it('a bill without its number starts with no separator', () => {
		expect(openingLine({ kind: 'bill', number: '', bill_date: '2026-03-31' }, 'paid')).toBe(
			`From the old books, billed ${on}`
		);
	});
	it('a difference stood on its date', () => {
		expect(openingLine({ kind: 'difference', number: '', bill_date: '2026-03-31' }, 'paid')).toBe(
			`From the old books, as of ${on}`
		);
	});
	it('an on-account entry was received from a customer, or paid to a supplier', () => {
		expect(
			openingLine({ kind: 'on_account', number: 'RV-9', bill_date: '2026-03-31' }, 'received')
		).toBe(`RV-9 · from the old books, received ${on}`);
		expect(openingLine({ kind: 'on_account', number: '', bill_date: '2026-03-31' }, 'paid')).toBe(
			`From the old books, paid ${on}`
		);
	});
});
