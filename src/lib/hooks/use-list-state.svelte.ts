/**
 * `createListState`: one list's state from its `ListConfig` (W3 lists, spec §5): the URL filters
 * (`createUrlFilters`), the page-state filters (`createPageFilters`, when the config has a page schema), the sort
 * (`createListSort`, narrowed by the view and the URL when the config's sort is a function) and the search box
 * (`createListSearch`). The page owns it (`export const snapshot = list.snapshot`): the snapshot is two opaque keys,
 * the search text and the member ids stay in memory (rule 10).
 *
 * `scopeKey` is what a bulk selection is scoped to: the filters, the page filters and the search, never the sort
 * (a new order shows the same rows; the selection stays). Call it during component setup.
 */
import { page } from '$app/state';
import {
	isPersonKey,
	type ListConfig,
	type ListUrlFilters
} from '#lib/components/data/list-config.ts';
import { filtersScopeKey } from './use-bulk-selection.svelte';
import { createListSearch, type ListSearch } from './use-list-search.svelte';
import { createListSort, type ListSort } from './use-list-sort.svelte';
import {
	createPageFilters,
	type PageFilters,
	type PageFiltersBase
} from './use-page-filters.svelte';
import { createUrlFilters, type UrlFilters } from './use-url-filters.svelte';

/** A list config with a person key in its URL: a programming error, never an API failure. */
class PersonKeyInUrlError extends Error {}

export interface ListState<U extends ListUrlFilters, P extends PageFiltersBase> {
	readonly config: ListConfig<U, P>;
	readonly filters: UrlFilters<U>;
	readonly page: PageFilters<P> | undefined;
	readonly sort: ListSort;
	readonly search: ListSearch;
	/**
	 * Shows the order Go applied (the first page's `meta.sort`) when the address did not say, from a read that has
	 * settled: while another sort loads, the meta is still the last one's. Call it during component setup.
	 */
	readBack(list: () => { isFetching: boolean; meta?: { sort?: string } } | undefined): void;
	/** every filter and the typed search off: the empty state's way out */
	clear(): void;
	/** the bulk selection's scope: filters, page filters and search; not the sort */
	readonly scopeKey: string;
	/** SvelteKit's `snapshot` of the list's page: opaque keys only */
	readonly snapshot: {
		capture: () => { search: string; page?: string };
		restore: (kept: { search?: string; page?: string }) => void;
	};
}

export function createListState<U extends ListUrlFilters, P extends PageFiltersBase>(
	config: ListConfig<U, P>,
	view: () => string = () => ''
): ListState<U, P> {
	// the type refuses a person key in the URL; a config it does not see (an `any`) is refused here, in dev and test
	if (import.meta.env.DEV || import.meta.env.MODE === 'test') {
		const people = Object.keys(config.url).filter(isPersonKey);
		if (people.length > 0) {
			throw new PersonKeyInUrlError(
				`list ${config.key}: ${people.join(', ')} would put a person id in the URL; make it a page filter`
			);
		}
	}
	const filters = createUrlFilters<U>(config.url, { accept: config.accept });
	const pageFilters = config.page ? createPageFilters<P>(config.page, config.key) : undefined;
	const search = createListSearch();
	const sort = createListSort(() =>
		typeof config.sort === 'function' ? config.sort(view(), page.url.searchParams) : config.sort
	);

	// kept as an effect of the state, never copied into a page (a stale meta would reset the sort Go just applied)
	const readBack: ListState<U, P>['readBack'] = (list) => {
		$effect(() => {
			const read = list();
			if (read && !read.isFetching) sort.applied(read.meta?.sort);
		});
	};

	return {
		config,
		filters,
		page: pageFilters,
		sort,
		search,
		readBack,
		clear() {
			filters.clearAll();
			pageFilters?.clearAll();
			search.value = '';
		},
		get scopeKey() {
			// each part under its own name: a URL filter called `page` or `q` is never shadowed (the sort is never in the URL
			// filters, so it stays out of the scope)
			return filtersScopeKey({
				url: filtersScopeKey(filters.filters),
				page: pageFilters?.values ?? null,
				q: search.value
			});
		},
		snapshot: {
			capture: () => ({
				search: search.snapshot.capture(),
				...(pageFilters ? { page: pageFilters.snapshot.capture() } : {})
			}),
			restore: (kept) => {
				search.snapshot.restore(kept?.search ?? '');
				pageFilters?.snapshot.restore(kept?.page ?? '');
			}
		}
	};
}
