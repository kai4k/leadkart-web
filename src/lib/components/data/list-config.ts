/**
 * The list config contract (W3 lists, spec §5): what one list declares so the shared toolbar, filter bar, sort menu,
 * saved views and register serve it. A rollout (W3 plans 4 and 6) adopts a list by writing its feature's
 * `list-config.ts` and nothing else shared:
 *
 *   // src/lib/features/<x>/list-config.ts
 *   export const ORDERS_LIST: ListConfig<OrdersUrl, OrdersPage> = {
 *     key: 'orders.orders',                       // Go's list registry key (plan 1 `ListSpec.Key`)
 *     fields: ORDER_FILTER_FIELDS,                // the bar: FilterBar kinds, a `member` field injected by the page
 *     url: ORDER_URL_FILTERS,                     // what the URL may hold: statuses, dates, amounts, places, record ids
 *     accept: filterAccept(ORDER_FILTER_FIELDS),
 *     page: ORDER_PAGE_FILTERS,                   // owner / team (member: true, a saved view keeps them), typed text
 *     sort: { options: [{ value: 'placed:desc', label: 'Newest first' }, ...] }, // Go's offered sorts, in its order
 *     register: ORDER_REGISTER_COLUMNS            // the register layout (the accounts lists)
 *   };
 *
 *   // the list's page (+page.svelte): one state, its snapshot (only opaque keys) brings search and page filters back
 *   const list = createListState(ORDERS_LIST, () => params.view);
 *   export const snapshot = list.snapshot;
 *
 *   // the app: the list's params from the state (a pure view-model, also read by the first screen) plus `sort`
 *   ordersList(() => orderListParams(list.filters.filters, list.page?.values, list.search.value, list.sort.value));
 *   <ListToolbar search=... fields={list.config.fields} urlFilters={list.filters} pageFilters={list.page}
 *                sort={list.sort} views={savedViewsMenu} export={exportAction} />
 *   <ListPane selection={createBulkSelection(() => list.scopeKey)} bulkActions={ORDER_BULK_ACTIONS} ... />
 *
 * `sort` may be a function of the view and the URL: a view or a URL filter served by its own Go statement offers fewer
 * sorts (Go's `x-view-sorts`), and the menu narrows with it. The sort types live with `createListSort`.
 */
import type { PageFiltersBase, PageFiltersSchema } from '#lib/hooks/use-page-filters.svelte.ts';
import type { ListSortSpec } from '#lib/hooks/use-list-sort.svelte.ts';
import type {
	UrlFilterAccept,
	UrlFiltersBase,
	UrlFiltersSchema
} from '#lib/hooks/use-url-filters.svelte.ts';
import type { FilterBarField } from './FilterBar.svelte';
import type { RegisterColumn } from './register.ts';

export type {
	ListSort,
	ListSortDir,
	ListSortOption,
	ListSortSpec
} from '#lib/hooks/use-list-sort.svelte.ts';

/** A list's sort: the offered set, or the set a view (`view`) or a URL filter (`url`) narrows it to. */
export type ListConfigSort =
	| ListSortSpec
	| ((view: string, url: Pick<URLSearchParams, 'get' | 'getAll' | 'has'>) => ListSortSpec);

export interface ListConfig<
	U extends UrlFiltersBase,
	P extends PageFiltersBase = PageFiltersBase,
	R = never
> {
	/** the list key of Go's registry (plan 1 `ListSpec.Key`, e.g. `crm.leads`); web-only lists are registered key-only */
	key: string;
	/** the filter bar */
	fields: FilterBarField[];
	/** what the URL holds */
	url: UrlFiltersSchema<U>;
	accept: UrlFilterAccept;
	/** page-state filters: member keys (a saved view keeps them) and typed text or phone (never saved) */
	page?: PageFiltersSchema<P>;
	sort: ListConfigSort;
	/** the register layout's columns (the accounts lists): the layout switch shows when a list has them */
	register?: RegisterColumn<R>[];
}
