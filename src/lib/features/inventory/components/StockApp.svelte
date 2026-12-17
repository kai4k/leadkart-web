<script lang="ts">
	/**
	 * The Stock app: an AppFrame of section nav (Medicines, Running low, Expiring soon, Inactive), the newest-first
	 * list of medicines the view and filters name, and the open medicine beside it. The route is
	 * `/inventory/{view}/{id?}`. The views and the search are Go filters (`status`, `low_stock`, `expiring_within_days`,
	 * `search`, `category`), read in SQL before the page is cut, never narrowed in the browser. The view and the filters
	 * live in the URL; the text typed in the search box is page state, never the address bar.
	 */
	import { createNewParam } from '#lib/hooks/use-new-param.svelte.ts';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Icon, Package, Plus } from '#lib/icons/index.ts';
	import ImportAction from '#lib/components/data/ImportAction.svelte';
	import {
		createListSearch,
		createPaneSelection,
		createUrlFilters,
		listQuery
	} from '#lib/hooks/index.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { NAV_ROUTES } from '#lib/config/nav.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { productFilterAccept, productFilterFields } from '../filter-fields';
	import { categoriesQuery, productsList } from '../queries';
	import { STOCK_NAV_LABEL, STOCK_VIEWS, stockViews, type StockView } from '../views';
	import {
		productListParams,
		productRow,
		STOCK_EMPTY,
		STOCK_NO_MATCH,
		type ProductUrlFilters
	} from '../view-models';
	import ProductCreateSheet from './ProductCreateSheet.svelte';
	import ProductDetail from './ProductDetail.svelte';

	let { view, id }: { view: StockView; id?: string } = $props();

	const filters = createUrlFilters<ProductUrlFilters>(
		{
			category: { type: 'string', label: 'Category' },
			dosage_form: { type: 'string', label: 'Dosage form' },
			missing: { type: 'string', label: 'Missing' }
		},
		{ accept: productFilterAccept }
	);

	let filtersOpen = $state(false);
	// "Add medicine" from the New menu (or n) lands here with ?new=1
	let adding = $state(false);
	createNewParam(
		() => (adding = true),
		() => session.canAny(...ACTION.catalogManage)
	);
	const canAdd = $derived(session.canAny(...ACTION.catalogManage));

	// the category names are read once the filter bar is opened
	const categories = categoriesQuery(() => filtersOpen);
	const fields = $derived(productFilterFields(categories.data ?? []));

	// the SKU or name typed in the search box: page state, never the URL (as Team, Leads and Orders keep theirs)
	const search = createListSearch();
	const products = productsList(() => productListParams(view, filters.filters, search.value));
	const now = new Date();

	const title = $derived(STOCK_VIEWS.find((v) => v.id === view)?.label ?? 'Medicines');

	// the path of this view, and of a medicine in it; the filters travel with both, the open medicine's tab does not
	const listPath = $derived(resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view }));
	const openPath = (productId: string) =>
		`${resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view, id: productId })}${listQuery()}`;
	// the open medicine is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('medicine', {
		id: () => id,
		path: (productId) => (productId ? openPath(productId) : `${listPath}${listQuery()}`)
	});
</script>

<svelte:head><title>Stock · LeadKart</title></svelte:head>
<PageHeader title="Stock" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Medicine">
		{#snippet nav()}<SectionNav
				items={stockViews(session.capabilities, session.inTenantContext)}
				label={STOCK_NAV_LABEL}
			/>{/snippet}

		{#snippet list()}
			<ListPane
				list={products}
				app="stock"
				{title}
				noun="medicines"
				testId="products-list"
				rowKey={(p) => p.id}
				empty={filters.hasActive || search.value !== '' ? STOCK_NO_MATCH : STOCK_EMPTY[view]}
			>
				{#snippet action()}
					<!-- medicines and batches from a file (Go's inventory.catalog.import, the import page's own rule) -->
					<ImportAction
						route={NAV_ROUTES.inventoryImport}
						caps={session.capabilities}
						inTenantContext={session.inTenantContext}
						href={resolve('/(app)/inventory/import/medicines')}
					/>
					{#if canAdd}
						<Button size="sm" onclick={() => (adding = true)}>
							<Icon icon={Plus} size="xs" /> Add medicine
						</Button>
					{/if}
				{/snippet}
				{#snippet toolbar()}
					<ListToolbar
						search={{
							value: search.value,
							onSearch: (q) => (search.value = q),
							label: 'Search medicines',
							placeholder: 'Search by SKU or name',
							maxlength: SEARCH_MAX
						}}
						{fields}
						urlFilters={filters}
						bind:filtersOpen
					/>
				{/snippet}
				{#snippet row(product)}
					{@const r = productRow(product, now, view)}
					<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet amount()}
							<span class="flex flex-col items-end gap-0.5">
								<span>{r.onHand}</span>
								<Badge variant={r.statusVariant} size="sm">{r.statusLabel}</Badge>
							</span>
						{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<ProductDetail {id} />{/key}
			{:else}
				<EmptyState
					icon={Package}
					title="Pick a medicine"
					description="Its stock, batches and ledger open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

<ProductCreateSheet
	bind:open={adding}
	onOpenChange={(o) => (adding = o)}
	onCreated={(newId) =>
		// not-a-guard: opens the medicine that was just added
		void goto(
			`${resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: 'medicines', id: newId })}` as ResolvedPathname
		)}
/>
