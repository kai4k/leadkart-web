import type { PageFilters, PageFiltersBase } from '#lib/hooks/use-page-filters.svelte.ts';
import type {
	UrlFilters,
	UrlFiltersBase,
	UrlFiltersSchema
} from '#lib/hooks/use-url-filters.svelte.ts';

// A test reads only the keys' labels from a schema, so a field may be partial.
type UrlFiltersOver = Partial<Omit<UrlFilters<UrlFiltersBase>, 'schema'>> & {
	schema?: Record<string, { type?: 'string' | 'string[]'; label?: string }>;
};

/** A `UrlFilters` double: nothing set, every action a no-op, until `over` says otherwise. Getters stay getters. */
export function fakeUrlFilters(over: UrlFiltersOver = {}): UrlFilters<UrlFiltersBase> {
	const filters: UrlFilters<UrlFiltersBase> = {
		schema: {} as UrlFiltersSchema<UrlFiltersBase>,
		filters: {},
		activeChips: [],
		hasActive: false,
		setFilter() {},
		clearFilter() {},
		setMany() {},
		clearAll() {},
		clearValue() {}
	};
	return Object.defineProperties(filters, Object.getOwnPropertyDescriptors(over));
}

/** The same for the filters a page keeps out of its URL. */
export function fakePageFilters(
	over: Partial<PageFilters<PageFiltersBase>> = {}
): PageFilters<PageFiltersBase> {
	const filters: PageFilters<PageFiltersBase> = {
		schema: {},
		listKey: 'test',
		values: {},
		memberValues: {},
		hasActive: false,
		chips: [],
		set() {},
		setMany() {},
		clear() {},
		clearAll() {},
		name() {},
		snapshot: { capture: () => '', restore() {} }
	};
	return Object.defineProperties(filters, Object.getOwnPropertyDescriptors(over));
}
