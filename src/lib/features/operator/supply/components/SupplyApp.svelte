<script lang="ts">
	/**
	 * The Supply app: the numbers LeadKart's own people verify before they are sold. The route is `/supply/{view}/{id?}`;
	 * a view the caller may not read (a typed link) is not shown, the same answer as a view that does not exist.
	 */
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import type { ListState, PageFiltersBase } from '#lib/hooks/index.ts';
	import { Truck } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import type { CatalogueUrlFilters, ContactUrlFilters } from '../filter-fields';
	import { supplyViewsFor, type SupplyView } from '../views';
	import CatalogueView from './CatalogueView.svelte';
	import QueueView from './QueueView.svelte';
	import UploadsView from './UploadsView.svelte';

	let {
		view,
		id,
		listState,
		catalogueState
	}: {
		view: SupplyView;
		id?: string;
		/** the contacts list's state (the page owns it: its snapshot brings the search back on Back) */
		listState: ListState<ContactUrlFilters, PageFiltersBase>;
		catalogueState: ListState<CatalogueUrlFilters, PageFiltersBase>;
	} = $props();

	const offered = $derived(supplyViewsFor(session.canAny));
	const available = $derived(offered.some((v) => v.id === view));
</script>

<svelte:head><title>Supply · LeadKart</title></svelte:head>
<PageHeader title={offered.find((v) => v.id === view)?.label ?? 'Supply'} />

<div data-app-fit>
	{#if !available}
		<EmptyState
			icon={Truck}
			title="This view isn't available"
			description="Pick another view of Supply from the list."
		/>
	{:else}
		{#key view}
			{#if view === 'catalogue'}
				<CatalogueView {id} listState={catalogueState} />
			{:else if view === 'uploads'}
				<UploadsView {id} />
			{:else}
				<QueueView {view} {id} listState={view === 'contacts' ? listState : undefined} />
			{/if}
		{/key}
	{/if}
</div>
