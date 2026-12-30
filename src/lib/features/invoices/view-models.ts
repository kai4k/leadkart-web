/**
 * Pure view-model helpers for the Invoices screens: DTO in, render-ready shape out. No fetch, no DOM, no stores. Money
 * is integer paise; days are `CalendarDate`s, so nothing here reads a wall clock (`today` is the company's business day,
 * handed in).
 */
import type { CalendarDate } from '@internationalized/date';
import type { BadgeVariant } from '#lib/components/ui/badge/index.ts';
import { fromDateOnly } from '#lib/utils/date-only.ts';
import { formatDate, plural } from '#lib/utils/format.ts';
import {
	INVOICE_STATUSES,
	invoiceSearch,
	toQuery,
	type InvoiceSort,
	type InvoiceStatus,
	type InvoiceUrlFilters
} from './invoice-filters';
import type { InvoiceRow, ListInvoicesParams } from './schemas';

/** The pill of each status: how Go's word reads beside the money. */
export const INVOICE_STATUS_PILL: Readonly<
	Record<InvoiceStatus, { label: string; variant: BadgeVariant }>
> = {
	open: { label: 'Open', variant: 'info' },
	overdue: { label: 'Overdue', variant: 'danger' },
	paid: { label: 'Paid', variant: 'success' },
	cancelled: { label: 'Cancelled', variant: 'neutral' }
};

/** The statuses as the filter bar offers them, in Go's order. */
export const INVOICE_STATUS_OPTIONS = INVOICE_STATUSES.map((value) => ({
	value,
	label: INVOICE_STATUS_PILL[value].label
}));

export interface InvoiceRowVm {
	id: string;
	/** the customer, or the number when Go has no name for the buyer */
	title: string;
	/** the number and the day it was issued, as the row's second line */
	sub: string;
	amount_paise: number;
	outstanding_paise: number;
	/** when the money is due, in words: "Due today", "Due in 6 days", "Overdue 12 days", "Paid", "Cancelled" */
	dueLabel: string;
	stateLabel: string;
	stateVariant: BadgeVariant;
}

const MS_PER_DAY = 86_400_000;

/**
 * Whole calendar days from `from` to `to`, negative when `to` is earlier. Both are read at UTC midnight, so the same
 * two days are that many days apart in every zone (a calendar day has no zone).
 */
function daysBetween(from: CalendarDate, to: CalendarDate): number {
	return Math.round((to.toDate('UTC').getTime() - from.toDate('UTC').getTime()) / MS_PER_DAY);
}

/**
 * How the due date reads on the company's business day. The status is Go's own, worked out from the same day, so it
 * names the money and the day says how close it is: 'open' counts down (its due day or later is "Due today", never a
 * negative count), 'overdue' counts up (at least one day), and a settled invoice says what it is instead.
 */
function dueLabel(status: InvoiceStatus, dueOn: string, today: CalendarDate): string {
	if (status === 'paid') return 'Paid';
	if (status === 'cancelled') return 'Cancelled';
	const due = fromDateOnly(dueOn);
	if (!due) return 'No due date';
	const days = daysBetween(today, due);
	if (status === 'overdue') return `Overdue ${plural(Math.max(1, -days), 'day', 'days')}`;
	return days > 0 ? `Due in ${plural(days, 'day', 'days')}` : 'Due today';
}

/** One invoice as the list shows it. */
export function invoiceRow(r: InvoiceRow, today: CalendarDate): InvoiceRowVm {
	const pill = INVOICE_STATUS_PILL[r.status];
	return {
		id: r.id,
		title: r.customer_name || r.number_display,
		sub: `${r.number_display} · ${formatDate(r.issued_at)}`,
		amount_paise: r.grand_total_paise,
		outstanding_paise: r.outstanding_paise,
		dueLabel: dueLabel(r.status, r.due_on, today),
		stateLabel: pill.label,
		stateVariant: pill.variant
	};
}

export const INVOICE_NO_MATCH = {
	title: 'No invoices match',
	description: 'Change the filters or the search to see more.'
};

export const INVOICE_NONE_YET = {
	title: 'No invoices yet',
	description: 'An invoice appears here once an order has been invoiced.'
};

/**
 * An empty result: with nothing filtered, the company simply has no invoices yet; with the search typed, which of the
 * two things the box asked for (Go reads one at a time) — Go's own shape rule decides.
 */
export function invoiceEmpty(narrowed: boolean, typed = ''): typeof INVOICE_NO_MATCH {
	const { number, customer } = invoiceSearch(typed);
	const searched = number
		? `Searched invoice numbers for “${number}”: text with a digit is read as a number.`
		: customer
			? `Searched customers whose name starts with “${customer}”.`
			: undefined;
	if (searched) return { ...INVOICE_NO_MATCH, description: searched };
	return narrowed ? INVOICE_NO_MATCH : INVOICE_NONE_YET;
}

/** What the list asks Go: the URL's filters and sort, and the typed search (page state, never in the URL). */
export function invoiceListParams(
	url: InvoiceUrlFilters,
	typed: string,
	sort: string
): ListInvoicesParams {
	return toQuery({
		...invoiceSearch(typed),
		issued: { from: url.issued_from, to: url.issued_to },
		status: url.status as InvoiceStatus | undefined,
		sort: sort as InvoiceSort
	});
}
