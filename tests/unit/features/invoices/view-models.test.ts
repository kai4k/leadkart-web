/**
 * The invoice row as the list shows it: who and what it is, the money, and how the due date reads on the company's
 * business day. The status is Go's own (it works it out from that same day), so the day only says how close it is.
 */
import { CalendarDate } from '@internationalized/date';
import { describe, expect, it } from 'vitest';
import {
	INVOICE_NO_MATCH,
	INVOICE_NONE_YET,
	INVOICE_STATUS_PILL,
	invoiceEmpty,
	invoiceRow
} from '#lib/features/invoices/view-models.ts';
import { fakeInvoiceRow } from '../../../support/fake/vitest.ts';

const today = new CalendarDate(2026, 12, 20);

const fakeRow = (over: Parameters<typeof fakeInvoiceRow>[0]) =>
	fakeInvoiceRow({ due_on: '2026-12-20', ...over });

describe('a row', () => {
	it('is named by the customer, or by its number when Go has no name for the buyer', () => {
		const vm = invoiceRow(
			fakeRow({ customer_name: 'Gupta Medicals', number_display: 'INV-2041' }),
			today
		);
		expect(vm.title).toBe('Gupta Medicals');
		expect(
			invoiceRow(fakeRow({ customer_name: '', number_display: 'INV-2041' }), today).title
		).toBe('INV-2041');
	});

	it('says its number and the day it was issued, and carries what is owed', () => {
		const vm = invoiceRow(
			fakeRow({
				number_display: 'INV-2041',
				issued_at: '2026-12-01T06:30:00+05:30',
				grand_total_paise: 250_000,
				outstanding_paise: 250_000
			}),
			today
		);
		expect(vm.sub).toBe('INV-2041 · 1 Dec 2026');
		expect(vm.amount_paise).toBe(250_000);
		expect(vm.outstanding_paise).toBe(250_000);
	});
});

describe('the due date in words', () => {
	it('counts down while the invoice is open, and its own day is today', () => {
		expect(invoiceRow(fakeRow({ status: 'open', due_on: '2026-12-26' }), today).dueLabel).toBe(
			'Due in 6 days'
		);
		expect(invoiceRow(fakeRow({ status: 'open', due_on: '2026-12-21' }), today).dueLabel).toBe(
			'Due in 1 day'
		);
		expect(invoiceRow(fakeRow({ status: 'open', due_on: '2026-12-20' }), today).dueLabel).toBe(
			'Due today'
		);
	});

	it('counts up while it is overdue, in Go’s own status', () => {
		expect(invoiceRow(fakeRow({ status: 'overdue', due_on: '2026-12-08' }), today).dueLabel).toBe(
			'Overdue 12 days'
		);
		expect(invoiceRow(fakeRow({ status: 'overdue', due_on: '2026-12-19' }), today).dueLabel).toBe(
			'Overdue 1 day'
		);
	});

	it('a day Go did not send reads as no due date rather than as a broken count', () => {
		expect(invoiceRow(fakeRow({ status: 'open', due_on: '' }), today).dueLabel).toBe('No due date');
		expect(invoiceRow(fakeRow({ status: 'open', due_on: '2026-02-30' }), today).dueLabel).toBe(
			'No due date'
		);
	});

	it('a settled invoice says what it is instead of a count', () => {
		expect(invoiceRow(fakeRow({ status: 'paid', due_on: '2026-12-08' }), today).dueLabel).toBe(
			'Paid'
		);
		expect(invoiceRow(fakeRow({ status: 'cancelled', due_on: '' }), today).dueLabel).toBe(
			'Cancelled'
		);
	});
});

describe('the status pill', () => {
	it('is one word and one variant per status of Go', () => {
		expect(INVOICE_STATUS_PILL).toEqual({
			open: { label: 'Open', variant: 'info' },
			overdue: { label: 'Overdue', variant: 'danger' },
			paid: { label: 'Paid', variant: 'success' },
			cancelled: { label: 'Cancelled', variant: 'neutral' }
		});
		for (const status of ['open', 'overdue', 'paid', 'cancelled'] as const) {
			const vm = invoiceRow(fakeRow({ status }), today);
			expect(vm.stateLabel).toBe(INVOICE_STATUS_PILL[status].label);
			expect(vm.stateVariant).toBe(INVOICE_STATUS_PILL[status].variant);
		}
	});
});

describe('an empty result', () => {
	it('with nothing filtered, the company has no invoices yet', () => {
		expect(invoiceEmpty(false)).toEqual(INVOICE_NONE_YET);
	});

	it('with the search typed, says which of the two things the box asked', () => {
		expect(invoiceEmpty(true, 'INV-2041').description).toContain('invoice numbers for “INV-2041”');
		expect(invoiceEmpty(true, 'Gupta').description).toContain('starts with “Gupta”');
		// too short to be asked at all: the filters alone are what matched nothing
		expect(invoiceEmpty(true, 'Gu')).toEqual(INVOICE_NO_MATCH);
		expect(invoiceEmpty(true).description).toBe(INVOICE_NO_MATCH.description);
	});
});
