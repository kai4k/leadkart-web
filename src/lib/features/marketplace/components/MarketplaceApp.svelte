<script lang="ts">
	/**
	 * The Marketplace app. The route is `/marketplace/{view}/{id?}`; each view is its own frame of section nav, list and
	 * record (`BrowseView`, `PurchasesView`, `WalletView`). A view the caller may not read (a typed link) is not shown:
	 * the same answer as a view that does not exist.
	 */
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import type { ListState, PageFiltersBase } from '#lib/hooks/index.ts';
	import { Store } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import type { MarketplaceUrlFilters } from '../filter-fields';
	import { marketViewsFor, type MarketView } from '../views';
	import BrowseView from './BrowseView.svelte';
	import PurchasesView from './PurchasesView.svelte';
	import WalletView from './WalletView.svelte';

	let {
		view,
		id,
		listState
	}: {
		view: MarketView;
		id?: string;
		/** the storefront's list state (the page owns it: its snapshot brings the search back on Back) */
		listState: ListState<MarketplaceUrlFilters, PageFiltersBase>;
	} = $props();

	const offered = $derived(marketViewsFor(session.canAny));
	const available = $derived(offered.some((v) => v.id === view));
</script>

<svelte:head><title>Marketplace · LeadKart</title></svelte:head>
<PageHeader title={offered.find((v) => v.id === view)?.label ?? 'Marketplace'} />

<div data-app-fit>
	{#if !available}
		<EmptyState
			icon={Store}
			title="This view isn't available"
			description="Pick another view of the Marketplace from the list."
		/>
	{:else if view === 'browse'}
		<BrowseView {id} {listState} />
	{:else if view === 'purchases'}
		<PurchasesView {id} />
	{:else}
		<WalletView />
	{/if}
</div>
