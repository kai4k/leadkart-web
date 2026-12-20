/**
 * The Receipts list's config (`ListConfig`, W3 lists spec §5): Go's `orders.receipts` list (ADR 0089). Its sorts, its
 * filters (what the money is, how it came, the day it came) and its search are Go's, said back to it as query parameters;
 * the sort Go applied is read back from the first page. A customer or an order the list is narrowed to arrives as a link
 * (`?customer_lead_id=`, `?order_id=`), not as a filter of the bar.
 */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import type { UrlFiltersSchema } from '#lib/hooks/index.ts';
import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
import { DAY_PRESETS } from '#lib/utils/period-presets.ts';

/** What the URL holds for the Receipts list (the dates are `received_from` and `received_to`). */
export type ReceiptUrlFilters = {
	status?: string[];
	method?: string[];
	received_from?: string;
	received_to?: string;
};

const RECEIPT_SORT: ListSortSpec = {
	options: [
		{ value: 'date:desc', label: 'Newest first' },
		{ value: 'date:asc', label: 'Oldest first' },
		{ value: 'amount:desc', label: 'Largest first' },
		{ value: 'amount:asc', label: 'Smallest first' }
	]
};

const STATUSES = [
	{ value: 'pending', label: 'Waiting for its order' },
	{ value: 'held', label: 'Advance of an order' },
	{ value: 'unapplied', label: 'All on account' },
	{ value: 'partly_applied', label: 'Partly applied' },
	{ value: 'applied', label: 'Applied' },
	{ value: 'cancelled', label: 'Cancelled' }
];

/** The ways money is received by hand, and the advance a cancelled order's money became (Go's `method`). */
const METHODS = ['upi', 'neft', 'rtgs', 'imps', 'cash', 'card_offline', 'order_transfer'] as const;

const RECEIPT_FILTER_FIELDS: FilterBarField[] = [
	{ key: 'status', label: 'Status', type: 'multi-select', options: STATUSES },
	{
		key: 'method',
		label: 'Method',
		type: 'multi-select',
		options: METHODS.map((m) => ({ value: m, label: paymentMethodLabel(m) }))
	},
	{ key: 'received', label: 'Received', type: 'date-range', presets: DAY_PRESETS }
];

const RECEIPT_URL_FILTERS: UrlFiltersSchema<ReceiptUrlFilters> = {
	status: { type: 'string[]', label: 'Status' },
	method: { type: 'string[]', label: 'Method' },
	received_from: { type: 'string', label: 'Received from' },
	received_to: { type: 'string', label: 'Received to' }
};

export const RECEIPTS_LIST: ListConfig<ReceiptUrlFilters> = {
	// Go's list registry key (`x-list-key`)
	key: 'orders.receipts',
	fields: RECEIPT_FILTER_FIELDS,
	url: RECEIPT_URL_FILTERS,
	accept: filterAccept(RECEIPT_FILTER_FIELDS),
	saved: {
		url: ['status', 'method', 'received_from', 'received_to']
	},
	sort: RECEIPT_SORT
};
