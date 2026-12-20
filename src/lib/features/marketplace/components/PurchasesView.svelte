<script lang="ts">
	/**
	 * My purchases: every purchase of the company (every member's), newest first, with who bought it, and the purchase
	 * beside the list. Filters (state, price mode, tier, bought on) and sort are in the URL; the typed search is page
	 * state. A purchase is a business record, so its id may be in the path (`/marketplace/purchases/{id}`).
	 */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { resolve } from '$app/paths';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { memberNamesQuery } from '#lib/features/users/index.ts';
	import { createListState, createPaneSelection, listQuery } from '#lib/hooks/index.ts';
	import { ShoppingBag } from '#lib/icons/index.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { PURCHASES_LIST } from '../list-config';
	import { purchasesList } from '../queries';
	import { buyerName, purchaseListParams, toPurchaseRow } from '../view-models';
	import { MARKET_NAV_LABEL, marketSectionViews } from '../views';
	import PurchaseDetail from './PurchaseDetail.svelte';

	let { id }: { id?: string } = $props();

	const listState = createListState(PURCHASES_LIST, () => 'purchases');
	const filters = $derived(listState.filters);
	const search = $derived(listState.search);
	const views = $derived(marketSectionViews(session.canAny));
	const me = $derived(session.principal?.membershipId ?? '');

	const purchases = purchasesList(() =>
		purchaseListParams(filters.filters, search.value, listState.sort.value)
	);
	// who bought: one names read for the loaded rows; refused (no directory right) it reads "A teammate"
	const names = memberNamesQuery(() => purchases.items.map((p) => p.buyer_membership_id));
	const purchaseRow = (p: (typeof purchases.items)[number]) =>
		toPurchaseRow(p, (m) => buyerName(m, me, names.data));

	const failureLine = (code: string | null) =>
		(code ? codeCopy(code) : undefined) ?? 'It did not go through';
	let filtersOpen = $state(false);
	const listPath = resolve('/(app)/marketplace/[view=marketview]/[[id=uuid]]', {
		view: 'purchases'
	});
	const openPath = (purchaseId: string) =>
		`${resolve('/(app)/marketplace/[view=marketview]/[[id=uuid]]', { view: 'purchases', id: purchaseId })}${listQuery()}`;
	const selection = createPaneSelection('purchase', {
		id: () => id,
		path: (purchaseId) => (purchaseId ? openPath(purchaseId) : `${listPath}${listQuery()}`)
	});

	function clearFilters() {
		filters.clearAll();
		search.value = '';
	}
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Purchase">
	{#snippet nav()}<SectionNav items={views} label={MARKET_NAV_LABEL} />{/snippet}

	{#snippet list()}
		<ListPane
			list={purchases}
			app="marketplace"
			title="My purchases"
			noun="purchases"
			testId="purchases-list"
			rowKey={(p) => p.id}
			empty={filters.hasActive || search.value !== ''
				? {
						title: 'No purchase matches',
						description: 'Try a different filter.',
						clear: clearFilters
					}
				: { title: 'No purchases yet', description: 'Leads your company buys show up here.' }}
		>
			{#snippet toolbar()}
				<ListToolbar
					views={savedViews}
					search={{
						value: search.value,
						onSearch: (q) => (search.value = q),
						label: 'Search purchases by place',
						placeholder: 'Search by place',
						maxlength: SEARCH_MAX
					}}
					fields={listState.config.fields}
					urlFilters={filters}
					sort={listState.sort}
					bind:filtersOpen
				/>
			{/snippet}
			{#snippet row(purchase)}
				{@const r = purchaseRow(purchase)}
				<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
					{#snippet title()}{r.rowTitle}{/snippet}
					{#snippet sub()}{[
							r.lead?.place,
							r.state === 'failed' ? failureLine(r.failureCode) : '',
							r.boughtAt,
							r.boughtBy
						]
							.filter(Boolean)
							.join(' · ')}{/snippet}
					{#snippet amount()}
						<span class="font-medium">{r.price.text}</span>
						{#if r.price.listText}
							<span class="text-muted-foreground line-through">{r.price.listText}</span>
						{/if}
					{/snippet}
					{#snippet trailing()}<Badge variant={r.stateTone}>{r.stateLabel}</Badge>{/snippet}
				</ListRow>
			{/snippet}
		</ListPane>
	{/snippet}

	{#snippet detail()}
		{#if id}
			{#key id}<PurchaseDetail {id} />{/key}
		{:else}
			<EmptyState
				icon={ShoppingBag}
				title="Pick a purchase"
				description="Its price, who bought it and its lead open here."
			/>
		{/if}
	{/snippet}
</AppFrame>
