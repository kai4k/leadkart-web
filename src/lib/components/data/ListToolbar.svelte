<script lang="ts" module>
	/** A list's two layouts: rows, or the register (a table with totals: the accounts lists). */
	export type ListLayout = 'list' | 'register';
</script>

<script
	lang="ts"
	generics="TFilters extends import('#lib/hooks/use-url-filters.svelte.ts').UrlFiltersBase"
>
	/**
	 * ListToolbar: THE toolbar of every list (spec §5: one toolbar), the same in every app, in its list pane's
	 * `toolbar`. One row that wraps in a narrow pane: the search box, the list's views (`views`: ResourceListPage's
	 * saved-view tabs; a feature renders its own menu into it, a component never imports a feature), the "Filters" toggle (`aria-expanded`, only when
	 * the list has filter fields), the sort menu (`sort`, `SortMenu`: the one sort contract), the layout switch
	 * (`layout`, list or register: the accounts lists), the page's own `actions` (a narrowing that is not a chip, "One
	 * customer") and the `export` slot (the list's `ExportAction`, its params from the list config plus `sort`). Under the
	 * row: the list's status chips (`status`, one-tap narrowings), the filter bar while open with any filter of the
	 * page's own (`extraFilters`), and the chips of what is on: URL filters and page-state filters (`pageFilters`, a
	 * member picked as the owner) alike.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import type { UrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import type { PageFilters, PageFiltersBase } from '#lib/hooks/use-page-filters.svelte.ts';
	import type { ListSort } from '#lib/hooks/use-list-sort.svelte.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
	import { Filter, Icon } from '#lib/icons/index.ts';
	import FilterBar, { type FilterBarField } from './FilterBar.svelte';
	import FilterChips, { type PageFilterChip } from './FilterChips.svelte';
	import SearchInput from './SearchInput.svelte';
	import SortMenu from './SortMenu.svelte';
	import { useShortcuts } from '#lib/hooks/use-shortcuts.svelte.ts';
	import { inOverlay, isPlainShortcut, singleKeysOn } from '#lib/utils/typing-target.ts';

	type Props = {
		/** the search box; a list Go cannot search by text (Purchase's) leaves it out and filters only */
		search?: {
			value: string;
			onSearch: (query: string) => void;
			label: string;
			placeholder?: string;
			maxlength?: number;
			/** a line under the box: why the typed text is not searched yet */
			hint?: string;
		};
		/** the filter bar's fields; none (or left out): no Filters toggle */
		fields?: FilterBarField[];
		urlFilters?: UrlFilters<TFilters>;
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
		/** the list's views (ResourceListPage's saved-view tabs) */
		views?: Snippet;
		/** the list or register layout (the accounts lists) */
		layout?: { value: ListLayout; set: (value: ListLayout) => void };
		/** the list's export (`ExportAction`), last in the row */
		export?: Snippet;
		/** the list's status chips (`StatusChips`), under the row */
		status?: Snippet;
	};
	let {
		search,
		fields = [],
		urlFilters,
		filtersOpen = $bindable(false),
		extraFilters,
		chips,
		pageFilters,
		actions,
		sort,
		views,
		layout,
		export: exportAction,
		status
	}: Props = $props();

	// the bar's fields it can serve: a member field writes the page filters, every other one the URL
	const barFields = $derived(
		fields.filter((f) => (f.type === 'member' ? pageFilters : urlFilters) !== undefined)
	);
	const hasFilters = $derived(barFields.length > 0 || Boolean(extraFilters));
	// the row draws only when something is in it (a list with status chips only has none)
	const hasRow = $derived(
		Boolean(search || views || hasFilters || sort || layout || actions || exportAction)
	);
	// / goes to the list's search (config/shortcuts.ts, 'lists'), never while typing or under an overlay
	let searchBox = $state<HTMLElement | null>(null);
	useShortcuts(() => (search ? ['list-search'] : []));
	function onWindowKeydown(e: KeyboardEvent) {
		if (e.key !== '/' || !singleKeysOn() || !isPlainShortcut(e)) return;
		if (inOverlay(document.activeElement)) return;
		const input = searchBox?.querySelector<HTMLElement>('input');
		if (!input) return;
		e.preventDefault();
		input.focus();
	}
	const pageChips = $derived([...(pageFilters?.chips ?? []), ...(chips ?? [])]);
	const layouts: { value: ListLayout; key: string }[] = [
		{ value: 'list', key: 'list.layoutList' },
		{ value: 'register', key: 'list.layoutRegister' }
	];
</script>

<svelte:window onkeydown={onWindowKeydown} />

{#if hasRow}
	<div class="flex flex-wrap items-center gap-2" data-slot="list-toolbar">
		{#if search}
			<div class="min-w-40 flex-1" bind:this={searchBox}>
				<SearchInput
					value={search.value}
					onSearch={search.onSearch}
					label={search.label}
					placeholder={search.placeholder}
					maxlength={search.maxlength}
					hint={search.hint}
				/>
			</div>
		{:else}
			<span class="flex-1"></span>
		{/if}
		{#if views}{@render views()}{/if}
		{#if hasFilters}
			<Button
				variant="secondary"
				size="sm"
				aria-expanded={filtersOpen}
				onclick={() => (filtersOpen = !filtersOpen)}
			>
				<Icon icon={Filter} size="xs" />
				{$_('list.filters')}
			</Button>
		{/if}
		{#if sort}<SortMenu {sort} />{/if}
		{#if layout}
			<!-- one layout is always on: a press on the on one (bits-ui's '') changes nothing -->
			<ToggleGroup.Root
				type="single"
				variant="segmented"
				size="sm"
				aria-label={$_('list.layout')}
				bind:value={
					() => layout.value,
					(next) => {
						const to = layouts.find((l) => l.value === next);
						if (to && to.value !== layout.value) layout.set(to.value);
					}
				}
			>
				{#each layouts as l (l.value)}
					<ToggleGroup.Item value={l.value}>{$_(l.key)}</ToggleGroup.Item>
				{/each}
			</ToggleGroup.Root>
		{/if}
		{#if actions}{@render actions()}{/if}
		{#if exportAction}{@render exportAction()}{/if}
	</div>
{/if}
{#if status}{@render status()}{/if}
{#if filtersOpen && hasFilters}
	{#if barFields.length > 0}
		<FilterBar fields={barFields} {urlFilters} {pageFilters} bind:open={filtersOpen} />
	{/if}
	{#if extraFilters}{@render extraFilters()}{/if}
{/if}
<FilterChips {urlFilters} {fields} extra={pageChips} />
