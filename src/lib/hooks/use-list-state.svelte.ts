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
import type { ListConfig } from '#lib/components/data/list-config.ts';
import { filtersScopeKey } from './use-bulk-selection.svelte';
import { createListSearch, type ListSearch } from './use-list-search.svelte';
import { createListSort, type ListSort } from './use-list-sort.svelte';
import {
	createPageFilters,
	type PageFilters,
	type PageFiltersBase
} from './use-page-filters.svelte';
import { createUrlFilters, type UrlFilters, type UrlFiltersBase } from './use-url-filters.svelte';

export interface ListState<U extends UrlFiltersBase, P extends PageFiltersBase> {
	readonly config: ListConfig<U, P>;
	readonly filters: UrlFilters<U>;
	readonly page: PageFilters<P> | undefined;
	readonly sort: ListSort;
	readonly search: ListSearch;
	/** the bulk selection's scope: filters, page filters and search; not the sort */
	readonly scopeKey: string;
	/** SvelteKit's `snapshot` of the list's page: opaque keys only */
	readonly snapshot: {
		capture: () => { search: string; page?: string };
		restore: (kept: { search?: string; page?: string }) => void;
	};
}

export function createListState<U extends UrlFiltersBase, P extends PageFiltersBase>(
	config: ListConfig<U, P>,
	view: () => string = () => ''
): ListState<U, P> {
	const filters = createUrlFilters<U>(config.url, { accept: config.accept });
	const pageFilters = config.page ? createPageFilters<P>(config.page, config.key) : undefined;
	const search = createListSearch();
	const sort = createListSort(() =>
		typeof config.sort === 'function' ? config.sort(view(), page.url.searchParams) : config.sort
	);

	return {
		config,
		filters,
		page: pageFilters,
		sort,
		search,
		get scopeKey() {
			return filtersScopeKey({
				...filters.filters,
				...(pageFilters ? { page: pageFilters.values } : {}),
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
