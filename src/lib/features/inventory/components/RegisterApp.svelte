<script
	lang="ts"
	generics="T extends { id: string; product_id: string }, U extends import('#lib/components/data/list-config.ts').ListUrlFilters"
>
	/**
	 * The frame of a company-wide Stock register (`BatchRegister`, `MovementRegister`): the Stock section nav, the
	 * list as a table where there is room (rows below that) and the medicine a row belongs to beside it. The route's
	 * id under these views is a MEDICINE's (`/inventory/batches/{product id}`).
	 */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { untrack, type Snippet } from 'svelte';
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { ListPane, ListToolbar } from '#lib/components/data/index.ts';
	import ListRegister from '#lib/components/data/ListRegister.svelte';
	import type { PageFilterChip } from '#lib/components/data/FilterChips.svelte';
	import type { RegisterColumn } from '#lib/components/data/list-register-columns.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import {
		createListLayout,
		createPaneSelection,
		listQuery,
		type InfiniteList,
		type ListState
	} from '#lib/hooks/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { REGISTER_VIEWS, STOCK_NAV_LABEL, stockViews, type RegisterView } from '../views';
	import ProductDetail from './ProductDetail.svelte';

	type Props = {
		view: RegisterView;
		id?: string;
		rows: InfiniteList<T, { sort?: string }>;
		listState: ListState<U, Record<never, never>>;
		columns: RegisterColumn<T>[];
		/** what the rows are, plural */
		noun: string;
		empty: { title: string; description: string };
		/** shown when a filter or the search matches nothing */
		noMatch: { title: string; description: string };
		/** the query a row adds to its medicine's path (which tab, which batch) */
		rowQuery: (row: T) => Record<string, string>;
		/** one row of the narrow list, given where it opens */
		rowContent: Snippet<[T, (row: T) => ResolvedPathname]>;
		chips?: readonly PageFilterChip[];
		/** the search box, on a list Go searches */
		searchBox?: { label: string; placeholder: string };
		filtersOpen?: boolean;
		/** the list's export, on a list Go exports */
		exportAction?: Snippet;
	};
	let {
		view,
		id,
		rows,
		listState,
		columns,
		noun,
		empty,
		noMatch,
		rowQuery,
		rowContent,
		chips,
		searchBox,
		filtersOpen = $bindable(false),
		exportAction
	}: Props = $props();

	// a register's column ids never change; only the cells inside them do (names that arrive later)
	const layout = createListLayout(
		untrack(() => columns.map((c) => c.id)),
		'register'
	);
	const register = $derived(layout.value === 'register');
	const title = $derived(REGISTER_VIEWS.find((v) => v.id === view)?.label ?? '');

	const listPath = $derived(resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view }));
	const productPath = (productId: string) =>
		resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view, id: productId });
	const selection = createPaneSelection('medicine', {
		id: () => id,
		path: (productId) =>
			`${productId ? productPath(productId) : listPath}${listQuery()}` as ResolvedPathname
	});
	// a row is a real link to its medicine: the list's filters travel, and what the row is about
	const rowHref = (item: T) => {
		const query = new SvelteURLSearchParams(listQuery());
		for (const [key, value] of Object.entries(rowQuery(item))) query.set(key, value);
		return `${productPath(item.product_id)}?${query}` as ResolvedPathname;
	};

	const filtered = $derived(listState.filters.hasActive || listState.search.value !== '');
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} {layout} />
{/snippet}

{#snippet detailPane()}
	{#if id}
		{#key id}<ProductDetail {id} />{/key}
	{/if}
{/snippet}

{#snippet registerTable()}
	<!-- a row opens its medicine beside the list: focus stays on the row instead of dropping to the page's body -->
	<div class="contents" data-sveltekit-reset="false">
		<ListRegister
			list={rows}
			{columns}
			sort={listState.sort}
			visibleColumns={layout.columns}
			onColumnsChange={(ids) => (layout.columns = ids)}
			{rowHref}
			{noun}
			caption="{title} register"
		/>
	</div>
{/snippet}

<svelte:head><title>{title} · LeadKart</title></svelte:head>
<PageHeader title="Stock" />

<div data-app-fit {@attach layout.attach}>
	<AppFrame
		bind:detailOpen={selection.detailOpen}
		detailTitle="Medicine"
		detail={id ? detailPane : undefined}
	>
		{#snippet nav()}<SectionNav
				items={stockViews(session.capabilities, session.inTenantContext)}
				label={STOCK_NAV_LABEL}
			/>{/snippet}

		{#snippet list()}
			<ListPane
				list={rows}
				app="stock"
				{title}
				{noun}
				testId="{view}-list"
				rowKey={(item) => item.id}
				empty={filtered ? { ...noMatch, clear: listState.clear } : empty}
				register={register ? registerTable : undefined}
			>
				{#snippet toolbar()}
					<ListToolbar
						views={savedViews}
						search={searchBox && {
							value: listState.search.value,
							onSearch: (q) => (listState.search.value = q),
							maxlength: SEARCH_MAX,
							...searchBox
						}}
						fields={listState.config.fields}
						urlFilters={listState.filters}
						sort={listState.sort}
						layout={layout.toggle}
						{chips}
						export={exportAction}
						bind:filtersOpen
					/>
				{/snippet}
				{#snippet row(item)}
					<div class="contents" data-sveltekit-reset="false">
						{@render rowContent(item, rowHref)}
					</div>
				{/snippet}
			</ListPane>
		{/snippet}
	</AppFrame>
</div>
