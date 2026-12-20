<script lang="ts">
	/** Every lead on sale or taken off it, with the lead and who bought it beside the list. */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, ListToolbar } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import {
		createPaneSelection,
		listQuery,
		type ListState,
		type PageFiltersBase
	} from '#lib/hooks/index.ts';
	import { Truck } from '#lib/icons/index.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import type { CatalogueUrlFilters } from '../filter-fields';
	import { catalogueList } from '../queries';
	import { catalogueListParams, toCatalogueRow } from '../view-models';
	import { SUPPLY_NAV_LABEL, supplySectionViews } from '../views';
	import CatalogueLeadDetail from './CatalogueLeadDetail.svelte';

	let {
		id,
		listState
	}: { id?: string; listState: ListState<CatalogueUrlFilters, PageFiltersBase> } = $props();

	const filters = $derived(listState.filters);
	const search = $derived(listState.search);
	const views = $derived(supplySectionViews(session.canAny));

	const leads = catalogueList(() =>
		catalogueListParams(filters.filters, search.value, listState.sort.value)
	);

	let filtersOpen = $state(false);
	const listPath = resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', { view: 'catalogue' });
	const openPath = (leadId: string) =>
		`${resolve('/(app)/supply/[view=supplyview]/[[id=uuid]]', { view: 'catalogue', id: leadId })}${listQuery()}`;
	const selection = createPaneSelection('lead', {
		id: () => id,
		path: (leadId) => (leadId ? openPath(leadId) : `${listPath}${listQuery()}`)
	});

	function clearFilters() {
		filters.clearAll();
		search.value = '';
	}
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Lead">
	{#snippet nav()}<SectionNav items={views} label={SUPPLY_NAV_LABEL} />{/snippet}

	{#snippet list()}
		<ListPane
			list={leads}
			app="supply"
			title="Catalogue"
			noun="leads"
			testId="catalogue-list"
			rowKey={(l) => l.id}
			empty={filters.hasActive || search.value !== ''
				? {
						title: 'No lead matches',
						description: 'Try a different filter or search.',
						clear: clearFilters
					}
				: {
						title: 'No leads in the catalogue yet',
						description: 'Verified contacts are listed here for companies to buy.'
					}}
		>
			{#snippet toolbar()}
				<ListToolbar
					views={savedViews}
					search={{
						value: search.value,
						onSearch: (q) => (search.value = q),
						label: 'Search leads by name or number',
						placeholder: 'Name or number',
						maxlength: SEARCH_MAX
					}}
					fields={listState.config.fields}
					urlFilters={filters}
					sort={listState.sort}
					bind:filtersOpen
				/>
			{/snippet}
			{#snippet row(lead)}
				{@const r = toCatalogueRow(lead)}
				<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
					{#snippet title()}{r.name}{/snippet}
					{#snippet sub()}{[r.place, r.slots].filter(Boolean).join(', ')}{/snippet}
					{#snippet amount()}<span class="tabular-nums">{r.price}</span>{/snippet}
					{#snippet trailing()}
						{#if r.unlisted}
							<Badge variant="secondary">Unlisted</Badge>
						{:else}
							<Badge variant={r.tierTone}>{r.tierLabel}</Badge>
						{/if}
					{/snippet}
				</ListRow>
			{/snippet}
		</ListPane>
	{/snippet}

	{#snippet detail()}
		{#if id}
			{#key id}<CatalogueLeadDetail {id} />{/key}
		{:else}
			<EmptyState
				icon={Truck}
				title="Pick a lead"
				description="Its details, buyers and listing open here."
			/>
		{/if}
	{/snippet}
</AppFrame>
