/**
 * The Receipts list's config (`ListConfig`, W3 lists spec §5): Go's `orders.receipts` list (ADR 0089). Its sorts, its
 * filters (what the money is, how it came, the day it came) and its search are Go's, said back to it as query parameters;
 * the sort Go applied is read back from the first page. A customer or an order the list is narrowed to arrives as a link
 * (`?customer_lead_id=`, `?order_id=`), not as a filter of the bar.
 */
import { filterAccept, type FilterBarField } from '#lib/components/data/index.ts';
import {
	SAVED_PAISE_MAX,
	type ListConfig,
	type ListSortOption,
	type ListSortSpec
} from '#lib/components/data/list-config.ts';
import type { PageFiltersSchema, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { isUuid } from '#lib/utils/uuid.ts';
import {
	CHEQUE_FILTER_FIELDS,
	CUSTOMER_FILTER_FIELDS,
	DUE_FILTER_FIELDS,
	SLIP_FILTER_FIELDS,
	type ChequeUrlFilters,
	type CustomerUrlFilters,
	type DueUrlFilters,
	type SlipUrlFilters
} from './filter-fields.ts';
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

const text = { type: 'string' } as const;

/** The owners and the team: page state, never in the URL. */
export type OwnerTeamFilters = { owner?: string[]; team?: string };
const OWNER_TEAM: PageFiltersSchema<OwnerTeamFilters> = {
	owner: { type: 'string[]', label: 'Owner', member: true },
	team: { type: 'string', label: 'Team', member: true }
};
const OWNER_KEYS = ['owner', 'team'] as const;

export const DUE_LIST: ListConfig<DueUrlFilters, OwnerTeamFilters> = {
	key: 'orders.receivables',
	fields: DUE_FILTER_FIELDS,
	url: {
		status: { ...text, label: 'Status' },
		bucket: { ...text, label: 'Days late' },
		missing: { ...text, label: 'Missing' },
		issued_from: { ...text, label: 'Issued from' },
		issued_to: { ...text, label: 'Issued to' },
		outstanding_min: { ...text, label: 'Outstanding from' },
		outstanding_max: { ...text, label: 'Outstanding up to' },
		cheque_in_hand: { ...text, label: 'Cheque in hand' }
	},
	accept: filterAccept(DUE_FILTER_FIELDS),
	page: OWNER_TEAM,
	saved: {
		url: [
			'status',
			'bucket',
			'missing',
			'issued_from',
			'issued_to',
			'outstanding_min',
			'outstanding_max',
			'cheque_in_hand'
		],
		page: OWNER_KEYS,
		max: { outstanding_min: SAVED_PAISE_MAX, outstanding_max: SAVED_PAISE_MAX }
	},
	sort: {
		options: [
			{ value: 'due:asc', label: 'Earliest due first' },
			{ value: 'outstanding:desc', label: 'Outstanding high to low' },
			{ value: 'outstanding:asc', label: 'Outstanding low to high' },
			{ value: 'issued:desc', label: 'Recently issued first' }
		]
	}
};

const SOONEST: ListSortOption = { value: 'cheque_date:asc', label: 'Cheque date (soonest first)' };
const LATEST: ListSortOption = { value: 'cheque_date:desc', label: 'Cheque date (latest first)' };
const LARGEST: ListSortOption = { value: 'amount:desc', label: 'Largest first' };
/** The views of cheques already dealt with read latest first (Go's `x-view-sorts` defaults). */
const HISTORY_VIEWS = ['bounced', 'cleared', 'returned', 'settled'];

export const CHEQUES_LIST: ListConfig<ChequeUrlFilters, { bank?: string }> = {
	key: 'orders.cheques',
	fields: CHEQUE_FILTER_FIELDS,
	url: {
		cheque_from: { ...text, label: 'Cheque date from' },
		cheque_to: { ...text, label: 'Cheque date to' },
		amount_min: { ...text, label: 'Amount from' },
		amount_max: { ...text, label: 'Amount up to' }
	},
	accept: filterAccept(CHEQUE_FILTER_FIELDS),
	page: { bank: { ...text, label: 'Bank' } },
	// the bank is a typed name: Go stores none
	saved: {
		url: ['cheque_from', 'cheque_to', 'amount_min', 'amount_max'],
		max: { amount_min: SAVED_PAISE_MAX, amount_max: SAVED_PAISE_MAX }
	},
	sort: (view) => ({
		options: HISTORY_VIEWS.includes(view) ? [LATEST, SOONEST, LARGEST] : [SOONEST, LATEST, LARGEST]
	})
};

export const SLIPS_LIST: ListConfig<SlipUrlFilters> = {
	key: 'orders.deposit_slips',
	fields: SLIP_FILTER_FIELDS,
	url: {
		bank_account: { type: 'string[]', label: 'Bank account' },
		state: { type: 'string[]', label: 'Status' },
		date_from: { ...text, label: 'Made from' },
		date_to: { ...text, label: 'Made to' }
	},
	accept: { ...filterAccept(SLIP_FILTER_FIELDS), bank_account: isUuid },
	saved: { url: ['bank_account', 'state', 'date_from', 'date_to'] },
	sort: { options: [{ value: 'date:desc', label: 'Newest first' }] }
};

export const CUSTOMERS_LIST: ListConfig<CustomerUrlFilters, OwnerTeamFilters> = {
	key: 'orders.customer_accounts',
	fields: CUSTOMER_FILTER_FIELDS,
	url: {
		hold: { ...text, label: 'Credit hold' },
		over_limit: { ...text, label: 'Over limit' },
		has_overdue: { ...text, label: 'Has overdue' }
	},
	accept: filterAccept(CUSTOMER_FILTER_FIELDS),
	page: OWNER_TEAM,
	saved: { url: ['hold', 'over_limit', 'has_overdue'], page: OWNER_KEYS },
	sort: {
		options: [
			{ value: 'oldest_due:asc', label: 'Oldest due first' },
			{ value: 'outstanding:desc', label: 'Outstanding high to low' }
		]
	}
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
