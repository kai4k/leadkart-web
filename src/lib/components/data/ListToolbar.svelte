<script lang="ts" generics="TFilters extends import('#lib/hooks/index.ts').UrlFiltersBase">
	/**
	 * ListToolbar: the toolbar of an app's list pane (`ListPane`'s `toolbar`), the same in every app: the search
	 * box, a "Filters" toggle (`aria-expanded`), the filter bar under it with any filter of the page's own
	 * (`extraFilters`, a typeahead), and the chips of what is on, URL filters and page-state chips alike. `actions`
	 * sits beside the toggle (a narrowing that is not a chip, "One customer"). `sort` adds the sort menu beside Filters
	 * (`SortMenu`, the one sort contract). The row wraps in a narrow pane.
	 */
	import type { Snippet } from 'svelte';
	import type { UrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import type { PageFilters, PageFiltersBase } from '#lib/hooks/use-page-filters.svelte.ts';
	import type { ListSort } from '#lib/hooks/use-list-sort.svelte.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Filter, Icon } from '#lib/icons/index.ts';
	import FilterBar, { type FilterBarField } from './FilterBar.svelte';
	import FilterChips, { type PageFilterChip } from './FilterChips.svelte';
	import SearchInput from './SearchInput.svelte';
	import SortMenu from './SortMenu.svelte';

	type Props = {
		/** the search box; a list Go cannot search by text (Purchase's) leaves it out and filters only */
		search?: {
			value: string;
			onSearch: (query: string) => void;
			label: string;
			placeholder?: string;
			maxlength?: number;
		};
		fields: FilterBarField[];
		urlFilters: UrlFilters<TFilters>;
		/** whether the filter bar is open (the page may read reference data only once it is) */
		filtersOpen?: boolean;
		/** a filter of the page's own, under the filter bar while it is open */
		extraFilters?: Snippet;
		/** chips of filters kept in page state, not the URL */
		chips?: readonly PageFilterChip[];
		/** the list's page-state filters (members, typed text): the bar's `member` fields write them, their chips show */
		pageFilters?: PageFilters<PageFiltersBase>;
		/** beside the Filters toggle */
		actions?: Snippet;
		/** the list's order: the sort menu beside Filters */
		sort?: ListSort;
	};
	let {
		search,
		fields,
		urlFilters,
		filtersOpen = $bindable(false),
		extraFilters,
		chips,
		pageFilters,
		actions,
		sort
	}: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-2">
	{#if search}
		<div class="min-w-40 flex-1">
			<SearchInput
				value={search.value}
				onSearch={search.onSearch}
				label={search.label}
				placeholder={search.placeholder}
				maxlength={search.maxlength}
			/>
		</div>
	{:else}
		<span class="flex-1"></span>
	{/if}
	<Button
		variant="secondary"
		size="sm"
		aria-expanded={filtersOpen}
		onclick={() => (filtersOpen = !filtersOpen)}
	>
		<Icon icon={Filter} size="xs" /> Filters
	</Button>
	{#if sort}<SortMenu {sort} />{/if}
	{#if actions}{@render actions()}{/if}
</div>
{#if filtersOpen}
	<FilterBar {fields} {urlFilters} {pageFilters} bind:open={filtersOpen} />
	{#if extraFilters}{@render extraFilters()}{/if}
{/if}
<FilterChips {urlFilters} {fields} extra={[...(pageFilters?.chips ?? []), ...(chips ?? [])]} />
