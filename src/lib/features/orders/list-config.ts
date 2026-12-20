/**
 * The quotations and orders lists' configs (`ListConfig`, W3 lists plan 6): Go's `orders.quotations` and
 * `orders.orders` lists (BFF 5bs). The owners and the team are the page's own state.
 */
import { filterAccept } from '#lib/components/data/index.ts';
import type { ListConfig, ListSortSpec } from '#lib/components/data/list-config.ts';
import type { PageFiltersSchema, UrlFiltersSchema } from '#lib/hooks/index.ts';
import { ORDER_FILTER_FIELDS, QUOTATION_FILTER_FIELDS } from './filter-fields';
import type { RecordPageFilters, RecordUrlFilters } from './view-models';

const SORT: ListSortSpec = {
	options: [
		{ value: 'placed:desc', label: 'Newest first' },
		{ value: 'placed:asc', label: 'Oldest first' },
		{ value: 'amount:desc', label: 'Amount high to low' },
		{ value: 'amount:asc', label: 'Amount low to high' }
	]
};

const PAGE_FILTERS: PageFiltersSchema<RecordPageFilters> = {
	owner: { type: 'string[]', label: 'Owner', member: true },
	team: { type: 'string', label: 'Team', member: true }
};

const PLACED: UrlFiltersSchema<
	Pick<RecordUrlFilters, 'status' | 'placed_from' | 'placed_to' | 'amount_min' | 'amount_max'>
> = {
	status: { type: 'string[]', label: 'Status' },
	placed_from: { type: 'string', label: 'Placed from' },
	placed_to: { type: 'string', label: 'Placed to' },
	amount_min: { type: 'string', label: 'Amount from' },
	amount_max: { type: 'string', label: 'Amount to' }
};

const common = {
	page: PAGE_FILTERS,
	saved: { page: ['owner', 'team'] },
	sort: SORT
};

export const ORDERS_LIST: ListConfig<RecordUrlFilters, RecordPageFilters> = {
	key: 'orders.orders',
	fields: ORDER_FILTER_FIELDS,
	url: {
		...PLACED,
		stock: { type: 'string', label: 'Stock' },
		invoiced: { type: 'string', label: 'Invoice' },
		dispatched: { type: 'string', label: 'Dispatch' }
	},
	accept: filterAccept(ORDER_FILTER_FIELDS),
	...common
};

export const QUOTATIONS_LIST: ListConfig<RecordUrlFilters, RecordPageFilters> = {
	key: 'orders.quotations',
	fields: QUOTATION_FILTER_FIELDS,
	url: { ...PLACED, needs_approval: { type: 'string', label: 'Needs approval' } },
	accept: filterAccept(QUOTATION_FILTER_FIELDS),
	...common
};
