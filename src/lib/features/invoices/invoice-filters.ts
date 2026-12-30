/**
 * The Invoices list's filters: the URL is the single source of truth, so these pure functions are the only place a
 * filter becomes a query. Go's `orders.invoices` list has ONE search box with two shapes — `number` (the whole invoice
 * number in any case, or its serial as digits) or `customer` (starts with, from three characters) — and refuses the
 * two together; `issued_from`/`issued_to` are the issue (business) days, each independent so a link with one end still
 * works.
 *
 * `toQuery` never sends a value Go would answer with a 400: a hand-edited or stale link is read as absent.
 */
import type { ListSortSpec } from '#lib/hooks/index.ts';
import { documentNumber, serverSearchText } from '#lib/utils/search-text.ts';
import { isDateOnly } from '#lib/utils/date-only.ts';
import { CUSTOMER_SEARCH_MIN, INVOICE_NUMBER_MAX, type ListInvoicesParams } from './schemas';

export { INVOICE_NUMBER_MAX };

/** Go's four statuses, exactly its values and order. */
export type InvoiceStatus = 'open' | 'overdue' | 'paid' | 'cancelled';
export const INVOICE_STATUSES: readonly InvoiceStatus[] = ['open', 'overdue', 'paid', 'cancelled'];

/** Go's sorts (`issued_at:desc` is its default): the cursor belongs to the sort it was made with. */
export type InvoiceSort = 'issued_at:desc' | 'issued_at:asc';
const DEFAULT_INVOICE_SORT: InvoiceSort = 'issued_at:desc';
export const INVOICE_SORT: ListSortSpec = {
	options: [
		{ value: 'issued_at:desc', label: 'Newest first' },
		{ value: 'issued_at:asc', label: 'Oldest first' }
	]
};

/** One box asks two things, and cannot know which is meant until something is typed. */
export const INVOICE_SEARCH_HINT = 'Invoice number, or the customer’s name';

/** What the list's filters are, as the page holds them. */
export interface InvoiceFilters {
	number?: string;
	customer?: string;
	issued?: { from?: string; to?: string };
	status?: InvoiceStatus;
	sort: InvoiceSort;
}

/** The URL keys this list may hold: Go's own spec, and nothing else (no page keys, no member filters, no amounts). */
export type InvoiceUrlFilters = {
	status?: string;
	issued_from?: string;
	issued_to?: string;
};

const isStatus = (value: unknown): value is InvoiceStatus =>
	INVOICE_STATUSES.includes(value as InvoiceStatus);

const sortOf = (value: unknown): InvoiceSort =>
	value === 'issued_at:asc' ? 'issued_at:asc' : DEFAULT_INVOICE_SORT;

/** A number Go takes: one word with a digit in it, up to its cap. */
const numberText = (value: string | null | undefined): string | undefined =>
	documentNumber(value ?? '', INVOICE_NUMBER_MAX);

/** A customer name Go takes: from three characters, trimmed, cut at its longest. */
const customerText = (value: string | null | undefined): string | undefined =>
	value ? serverSearchText(value, CUSTOMER_SEARCH_MIN) : undefined;

/** A day Go takes: a real calendar day, never `2026-02-30`. */
const day = (value: string | null | undefined): string | undefined =>
	value && isDateOnly(value) ? value : undefined;

/** The range's ends, or neither: a range that ends before it starts is Go's 400, so neither end is sent. */
function rangeParams(
	issued: InvoiceFilters['issued']
): Pick<ListInvoicesParams, 'issued_from' | 'issued_to'> {
	const from = day(issued?.from);
	const to = day(issued?.to);
	if (from && to && from > to) return {};
	return { issued_from: from, issued_to: to };
}

/**
 * What the search box asks, by the shape of what was typed: a document number (anything in the number's shape with a
 * digit in it) is the number; anything else is the customer's name, once it is long enough. Nothing typed, or too
 * short, asks nothing.
 */
export function invoiceSearch(typed: string): Pick<ListInvoicesParams, 'number' | 'customer'> {
	const number = numberText(typed);
	if (number) return { number };
	const customer = customerText(typed);
	return customer ? { customer } : {};
}

/** What the list sends Go: the search box's one field, the range's ends, the status and the sort. */
export function toQuery(f: InvoiceFilters): ListInvoicesParams {
	const number = numberText(f.number);
	const params: ListInvoicesParams = {
		// a number wins: Go refuses the two together, so the customer is only asked on its own
		number,
		customer: number ? undefined : customerText(f.customer),
		...rangeParams(f.issued),
		status: isStatus(f.status) ? f.status : undefined,
		sort: sortOf(f.sort)
	};
	return clean(params);
}

/** The filters a URL holds; a value Go would refuse is read as absent, so it is never shown and never sent. */
export function fromSearchParams(sp: Pick<URLSearchParams, 'get'>): InvoiceFilters {
	const from = day(sp.get('issued_from'));
	const to = day(sp.get('issued_to'));
	const status = sp.get('status');
	return clean<InvoiceFilters>({
		number: numberText(sp.get('number')),
		customer: customerText(sp.get('customer')),
		issued: from || to ? { from, to } : undefined,
		status: isStatus(status) ? status : undefined,
		sort: sortOf(sp.get('sort'))
	});
}

function clean<T extends object>(o: T): T {
	return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}
