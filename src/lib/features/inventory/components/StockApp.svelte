<script lang="ts">
	/**
	 * The Stock app: an AppFrame of section nav (Medicines, Running low, Expiring soon, Inactive), the newest-first
	 * list of medicines the view and filters name, and the open medicine beside it. The route is
	 * `/inventory/{view}/{id?}`. The views and the search are Go filters (`status`, `low_stock`, `expiring_within_days`,
	 * `search`, `category`), read in SQL before the page is cut, never narrowed in the browser.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import {
		FilterBar,
		FilterChips,
		ListPane,
		ListRow,
		SearchInput
	} from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Filter, Icon, Package, Plus } from '#lib/icons/index.ts';
	import { createPaneSelection, createUrlFilters } from '#lib/hooks/index.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { productFilterFields } from '../filter-fields';
	import { categoriesQuery, productsList } from '../queries';
	import {
		productListParams,
		productRow,
		STOCK_VIEWS,
		type ProductUrlFilters,
		type StockView
	} from '../view-models';
	import ProductCreateSheet from './ProductCreateSheet.svelte';
	import ProductDetail from './ProductDetail.svelte';

	let { view, id }: { view: StockView; id?: string } = $props();

	const filters = createUrlFilters<ProductUrlFilters>({
		q: { type: 'string', label: 'Search' },
		category: { type: 'string', label: 'Category' },
		dosage_form: { type: 'string', label: 'Dosage form' }
	});

	let filtersOpen = $state(false);
	let adding = $state(false);
	const canAdd = $derived(session.canAny(...ACTION.catalogManage));

	// the category names are read once the filter bar is opened
	const categories = categoriesQuery(() => filtersOpen);
	const fields = $derived(productFilterFields(categories.data ?? []));

	const products = productsList(() => productListParams(view, filters.filters));
	const now = new Date();

	const views = STOCK_VIEWS.map((v) => ({
		href: resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view: v.id }),
		label: v.label
	}));
	const title = $derived(STOCK_VIEWS.find((v) => v.id === view)?.label ?? 'Medicines');

	// the path of this view, and of a medicine in it; the search and filters travel with both
	const listPath = $derived(resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view }));
	const openPath = (productId: string) =>
		`${resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', { view, id: productId })}${page.url.search}`;
	// the open medicine is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('medicine', {
		id: () => id,
		path: (productId) => (productId ? openPath(productId) : `${listPath}${page.url.search}`)
	});
</script>

<svelte:head><title>Stock · LeadKart</title></svelte:head>
<PageHeader title="Stock" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Medicine">
		{#snippet nav()}<SectionNav items={views} label="Stock views" />{/snippet}

		{#snippet list()}
			<ListPane
				list={products}
				app="stock"
				{title}
				noun="medicines"
				testId="products-list"
				rowKey={(p) => p.id}
				empty={filters.hasActive
					? { title: 'No medicine matches', description: 'Try a different search or filter.' }
					: view === 'low'
						? {
								title: 'Nothing is running low',
								description: 'Every medicine is above its reorder level.'
							}
						: view === 'expiring'
							? {
									title: 'Nothing is expiring soon',
									description: 'No batch is close to its last sale day.'
								}
							: view === 'held'
								? {
										title: 'Nothing is held back',
										description: 'No medicine has stock set apart.'
									}
								: view === 'inactive'
									? {
											title: 'No inactive medicines',
											description: 'A medicine you make inactive is kept here.'
										}
									: {
											title: 'No medicines yet',
											description: 'Add what you sell to start tracking its stock.'
										}}
			>
				{#snippet action()}
					{#if canAdd}
						<Button size="sm" onclick={() => (adding = true)}>
							<Icon icon={Plus} size="xs" /> Add medicine
						</Button>
					{/if}
				{/snippet}
				{#snippet toolbar()}
					<div class="flex items-center gap-2">
						<div class="min-w-0 flex-1">
							<SearchInput
								value={filters.filters.q ?? ''}
								onSearch={(q) => filters.setFilter('q', q || undefined)}
								label="Search medicines"
								placeholder="Search by SKU or name"
								maxlength={100}
							/>
						</div>
						<Button
							variant="secondary"
							size="sm"
							aria-expanded={filtersOpen}
							onclick={() => (filtersOpen = !filtersOpen)}
						>
							<Icon icon={Filter} size="xs" /> Filters
						</Button>
					</div>
					{#if filtersOpen}
						<FilterBar {fields} urlFilters={filters} bind:open={filtersOpen} />
					{/if}
					<FilterChips urlFilters={filters} />
				{/snippet}
				{#snippet row(product)}
					{@const r = productRow(product, now)}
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
