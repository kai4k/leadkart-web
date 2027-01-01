/**
 * The list config contract (W3 lists, spec §5): what one list declares so the shared toolbar, filter bar, sort menu,
 * and register serve it. A rollout (W3 plans 4 and 6) adopts a list by writing its feature's
 * `list-config.ts` and nothing else shared:
 *
 *   // src/lib/features/<x>/list-config.ts
 *   export const ORDERS_LIST: ListConfig<OrdersUrl, OrdersPage> = {
 *     key: 'orders.orders',                       // Go's list registry key (plan 1 `ListSpec.Key`)
 *     fields: ORDER_FILTER_FIELDS,                // the bar: FilterBar kinds, a `member` field injected by the page
 *     url: ORDER_URL_FILTERS,                     // what the URL may hold: statuses, dates, amounts, places, record ids
 *     accept: filterAccept(ORDER_FILTER_FIELDS),
 *     page: ORDER_PAGE_FILTERS,                   // owner / team (member: true: opaque keys, never in the URL), typed text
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
 *                sort={list.sort} export={exportAction} />
 *   <ListPane selection={createBulkSelection(() => list.scopeKey)} bulkActions={ORDER_BULK_ACTIONS} ... />
 *
 * `sort` may be a function of the view and the URL: a view or a URL filter served by its own Go statement offers fewer
 * sorts (Go's `x-view-sorts`), and the menu narrows with it. The sort types live with `createListSort`.
 */
import type { Component } from 'svelte';
import type { PageFiltersBase, PageFiltersSchema } from '#lib/hooks/use-page-filters.svelte.ts';
import type { ListSortSpec } from '#lib/hooks/use-list-sort.svelte.ts';
import type {
	UrlFilterAccept,
	UrlFiltersBase,
	UrlFiltersSchema
} from '#lib/hooks/use-url-filters.svelte.ts';
import type { FilterBarField, MemberFieldProps } from './FilterBar.svelte';
import type { RegisterColumn } from './list-register-columns.ts';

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

/** The owner and team filters of a list's page, over the member field the route hands in. */
export const ownerTeamFields = (component: Component<MemberFieldProps>): FilterBarField[] => [
	{ key: 'owner', label: 'Owner', type: 'member', member: { component, multiple: true } },
	{ key: 'team', label: 'Team', type: 'member', member: { component, multiple: false } }
];

/** The words of a key whose value is a person, member, staff or company id (CLAUDE.md rule 10). */
const PERSON_WORDS = [
	'assignee',
	'owner',
	'member',
	'membership',
	'person',
	'user',
	'staff',
	'manager',
	'reports_to',
	'responsible',
	'requester',
	'actor',
	'created_by',
	'assigned_to',
	'rep',
	'tenant',
	'company'
] as const;
/** The words a `<thing>_<word>_id` key ends in when its value is one of those ids. */
const PERSON_ID_WORDS = ['membership', 'person', 'user', 'staff', 'tenant'] as const;

type PersonWord = (typeof PERSON_WORDS)[number];
type PersonIdWord = (typeof PERSON_ID_WORDS)[number];

/** A URL filter key whose value would be a person, member, staff or company id: `owner`, `assignee_ids`, `x_user_id`. */
type PersonKey =
	| PersonWord
	| `${PersonWord}_id`
	| `${PersonWord}_ids`
	| `${string}_${PersonIdWord}_id`
	| `${string}_${PersonIdWord}_ids`;

const PERSON_KEY = new RegExp(
	`^(${PERSON_WORDS.join('|')})(_ids?)?$|_(${PERSON_ID_WORDS.join('|')})_ids?$`
);

/** True for a key `PersonKey` names (the same words at run time). */
export function isPersonKey(key: string): boolean {
	return PERSON_KEY.test(key);
}

declare const personInUrl: unique symbol;
/** What a person key of a list's URL would have to be: nothing a URL filter field is, so no config compiles with one. */
interface PersonFiltersArePageFilters {
	readonly [personInUrl]: 'a person filter is a page filter (`page`, `member: true`), never the URL';
}

/** The URL filters a list may have: no key holds a person, member, staff or company id (CLAUDE.md rule 10). */
export type ListUrlFilters = UrlFiltersBase & { readonly [K in PersonKey]?: never };

/** Go's largest amount in a saved view, in paise (BFF §5bv). */
export const SAVED_PAISE_MAX = 5_999_999_999;

/** What one list lets a saved view keep: Go refuses the whole save for any other key or value. */
export interface SavedKeys {
	/** URL filter keys Go stores for this list */
	url?: readonly string[];
	/** a URL key Go stores under another name: this list's key to Go's */
	as?: Readonly<Record<string, string>>;
	/** page filter keys Go stores (record ids only, never typed text) */
	page?: readonly string[];
	/** a URL key holding a whole number Go bounds, by its largest: a larger one is not stored */
	max?: Readonly<Record<string, number>>;
	/** false for a list whose sort Go does not register */
	sort?: false;
	/** true for a list Go can watch: a view's owner is told about new matching rows */
	alerts?: true;
}

/**
 * A list's config. `U` is what its URL may hold and is refused when it has a `PersonKey` (an owner, a requester, a
 * team): those filters are `page` filters, opaque keys in page state. `createListState` checks the same at run time
 * under dev and test, for a config the type does not see.
 */
export interface ListConfig<
	U extends ListUrlFilters,
	P extends PageFiltersBase = PageFiltersBase,
	R = never
> {
	/** the list key of Go's registry (plan 1 `ListSpec.Key`, e.g. `crm.leads`); web-only lists are registered key-only */
	key: string;
	/** the filter bar */
	fields: FilterBarField[];
	/** what the URL holds: never a person key */
	url: UrlFiltersSchema<U> & { readonly [K in PersonKey]?: PersonFiltersArePageFilters };
	accept: UrlFilterAccept;
	/** page-state filters: member keys (opaque, never in the URL) and typed text or phone */
	page?: PageFiltersSchema<P>;
	sort: ListConfigSort;
	/** what a saved view of this list may keep (Go's registry); absent: sort and layout only */
	saved?: SavedKeys;
	/** the register layout's columns (the accounts lists): the layout switch shows when a list has them */
	register?: RegisterColumn<R>[];
}
