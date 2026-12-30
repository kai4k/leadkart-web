<script lang="ts">
	/**
	 * The Stock app: an AppFrame of section nav (Medicines, Running low, Expiring soon, Inactive), the newest-first
	 * list of medicines the view and filters name, and the open medicine beside it. The route is
	 * `/inventory/{view}/{id?}`. The views and the search are Go filters (`status`, `low_stock`, `expiring_within_days`,
	 * `search`, `category`), read in SQL before the page is cut, never narrowed in the browser. The view and the filters
	 * live in the URL; the text typed in the search box is page state, never the address bar.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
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
		createListLayout,
		createListState,
		createPaneSelection,
		listQuery
	} from '#lib/hooks/index.ts';
	import { toast } from 'svelte-sonner';
	import ListRegister from '#lib/components/data/ListRegister.svelte';
	import { activeGstRatesQuery } from '#lib/features/company-settings/index.ts';
	import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import { keepSkipped, selectionLimitError } from '#lib/utils/bulk-change-toast.ts';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { EXPORT_ACCESS, NAV_ROUTES } from '#lib/config/nav.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { medicineBulkActions, PRODUCT_BULK_LIMIT, type ProductBulkKind } from '../bulk-actions';
	import { productFilterFields } from '../filter-fields';
	import { MEDICINES_LIST } from '../list-config';
	import {
		bulkProductsMutation,
		categoriesQuery,
		exportProducts,
		productsList,
		scheduleClassesQuery
	} from '../queries';
	import { STOCK_NAV_LABEL, STOCK_VIEWS, stockViews, type StockView } from '../views';
	import { productListParams, productRow, STOCK_EMPTY, STOCK_NO_MATCH } from '../view-models';
	import ProductCreateSheet from './ProductCreateSheet.svelte';
	import ProductDetail from './ProductDetail.svelte';

	let { view, id }: { view: StockView; id?: string } = $props();

	const listState = createListState(MEDICINES_LIST, () => view);
	const layout = createListLayout((MEDICINES_LIST.register ?? []).map((c) => c.id));

	let filtersOpen = $state(false);
	const canAdd = $derived(session.canAny(...ACTION.catalogManage));
	// "Add medicine" from the New menu (or n) lands here with ?new=1, under the button's own rule
	let adding = $state(false);
	createNewParam(
		() => (adding = true),
		() => canAdd
	);

	// the categories, schedules and GST rates are read once the filter bar is opened
	const categories = categoriesQuery(() => filtersOpen);
	const schedules = scheduleClassesQuery(() => filtersOpen);
	const gstRates = activeGstRatesQuery(() => filtersOpen);
	const fields = $derived(
		productFilterFields({
			view,
			categories: categories.data,
			schedules: schedules.data?.items.filter((s) => s.active),
			gstRates: gstRates.data?.items
		})
	);

	// the SKU or name typed in the search box is page state (listState.search), never the URL
	const productParams = $derived(
		productListParams(view, listState.filters.filters, listState.search.value, listState.sort.value)
	);
	const products = productsList(() => productParams);
	listState.readBack(() => products);
	const filtered = $derived(listState.filters.hasActive || listState.search.value !== '');

	// the ticked medicines (cleared when the view, filters or search change)
	const picked = createBulkSelection<{ id: string }>(
		() => `${view}|${listState.scopeKey}`,
		() => products.items
	);
	const bulk = bulkProductsMutation();
	// other ticks are another intent
	const submitBulk = createCommandSubmit(bulk, () => [...picked.selected].join());
	const runBulk = async (kind: ProductBulkKind) => {
		const refused = selectionLimitError(picked.count, PRODUCT_BULK_LIMIT);
		if (refused) return void toast.error(refused);
		// a failure is toasted by the mutation and the ticks stay for another try
		const result = await submitBulk({ kind, ids: [...picked.selected] }, kind).catch(
			() => undefined
		);
		if (result) keepSkipped(picked, result.skipped, (s) => s.product_id);
	};
	const bulkActions = $derived(
		medicineBulkActions({ manage: session.canAny(...ACTION.catalogManage), view }, runBulk)
	);
	const register = $derived(layout.value === 'register');
	// the register takes the whole width until a medicine is open
	const showDetail = $derived(!register || Boolean(id));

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

{#snippet savedViews()}
	<SavedViewsMenu list={listState} {layout} />
{/snippet}

{#snippet exportMedicines()}
	<ExportAction
		access={EXPORT_ACCESS.catalog}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/inventory/products/export', (format) =>
			exportProducts(productParams, format)
		)}
	/>
{/snippet}

{#snippet detailPane()}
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

{#snippet registerTable()}
	<ListRegister
		list={products}
		columns={MEDICINES_LIST.register ?? []}
		sort={listState.sort}
		visibleColumns={layout.columns}
		onColumnsChange={(ids) => (layout.columns = ids)}
		rowHref={(p) => openPath(p.id)}
		noun="medicines"
		caption="{title} register"
	/>
{/snippet}

<svelte:head><title>Stock · LeadKart</title></svelte:head>
<PageHeader title="Stock" />

<div data-app-fit {@attach layout.attach}>
	<AppFrame
		bind:detailOpen={selection.detailOpen}
		detailTitle="Medicine"
		detail={showDetail ? detailPane : undefined}
	>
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
				empty={filtered ? { ...STOCK_NO_MATCH, clear: listState.clear } : STOCK_EMPTY[view]}
				selection={bulkActions.length > 0 && !register ? picked : undefined}
				{bulkActions}
				register={register ? registerTable : undefined}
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
						views={savedViews}
						search={{
							value: listState.search.value,
							onSearch: (q) => (listState.search.value = q),
							label: 'Search medicines',
							placeholder: 'Search by SKU or name',
							maxlength: SEARCH_MAX
						}}
						{fields}
						urlFilters={listState.filters}
						sort={listState.sort}
						export={exportMedicines}
						layout={layout.toggle}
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
