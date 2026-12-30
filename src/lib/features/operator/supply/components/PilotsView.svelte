<script lang="ts">
	/** The companies buying marketplace leads free, and how much of each allowance is gone. A name opens that company. */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { ListToolbar, type DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Button, EmptyState } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { createEnterScope } from '#lib/features/operator/scope/index.ts';
	import { EnterScopeDialog } from '#lib/features/operator/scope/operator-scope-screens.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import { Truck } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { SEARCH_MAX } from '#lib/utils/search-text.ts';
	import { SUPPLY_PILOTS_LIST } from '../list-config';
	import { pilotsList } from '../queries';
	import type { Entitlement } from '../schemas';
	import { pilotEntry, pilotListParams, toPilotRow } from '../view-models';
	import { canReadPilots, SUPPLY_NAV_LABEL, supplySectionViews } from '../views';

	const readable = $derived(canReadPilots(session.canAny));
	const views = $derived(supplySectionViews(session.canAny));
	const listState = createListState(SUPPLY_PILOTS_LIST);
	const filters = $derived(listState.filters);
	const search = $derived(listState.search);
	const pilots = pilotsList(
		() => pilotListParams(filters.filters, search.value, listState.sort.value),
		() => canReadPilots(session.canAny)
	);
	const enter = createEnterScope();

	const columns: DataTableColumn<Entitlement>[] = [
		{ id: 'company', header: 'Company', cell: company, primary: true },
		{ id: 'mode', header: 'Buys', accessor: (e) => toPilotRow(e).mode, hideBelow: 'lg' },
		{ id: 'used', header: 'Used', accessor: (e) => toPilotRow(e).used, align: 'end' },
		{ id: 'left', header: 'Left', accessor: (e) => toPilotRow(e).left, align: 'end' },
		{ id: 'ends', header: 'Ends on', accessor: (e) => toPilotRow(e).endsOn },
		{
			id: 'cap',
			header: 'Daily cap',
			accessor: (e) => toPilotRow(e).dailyCap,
			align: 'end',
			hideBelow: 'md'
		},
		{
			id: 'today',
			header: 'Used today',
			accessor: (e) => toPilotRow(e).usedToday,
			align: 'end',
			hideBelow: 'md'
		}
	];
</script>

{#snippet savedViews()}
	<SavedViewsMenu list={listState} />
{/snippet}

{#snippet company(e: Entitlement)}
	<Button
		variant="link"
		loading={enter.entering?.slug === e.slug}
		onclick={() => enter.start(...pilotEntry(e))}
	>
		{e.company_name}
	</Button>
{/snippet}

<svelte:head><title>Supply · LeadKart</title></svelte:head>
<PageHeader title="Pilots" />

<div data-app-fit>
	{#if !readable}
		<EmptyState
			icon={Truck}
			title="This view isn't available"
			description="Pick another view of Supply from the list."
		/>
	{:else}
		<AppFrame>
			{#snippet nav()}<SectionNav items={views} label={SUPPLY_NAV_LABEL} />{/snippet}

			{#snippet list()}
				<div class="flex flex-col gap-4 p-4" data-testid="pilots-view">
					<ListToolbar
						views={savedViews}
						search={{
							value: search.value,
							onSearch: (q) => (search.value = q),
							label: 'Search companies by name',
							placeholder: 'Company name',
							maxlength: SEARCH_MAX
						}}
						fields={listState.config.fields}
						urlFilters={filters}
						sort={listState.sort}
					/>
					<DataTable
						{columns}
						data={pilots.items}
						pagination={{ mode: 'cursor', list: pilots }}
						getRowId={(e) => e.tenant_id}
						noun="companies"
						caption="Pilots"
					>
						{#snippet empty()}
							{#if filters.hasActive || search.value}
								<EmptyState
									icon={Truck}
									title="No company matches"
									description="Try a different filter or name."
								/>
							{:else}
								<EmptyState
									icon={Truck}
									title="No allowances yet"
									description="Open a company and set one on its Marketplace page."
								/>
							{/if}
						{/snippet}
					</DataTable>
				</div>
			{/snippet}
		</AppFrame>
	{/if}
</div>

<EnterScopeDialog entry={enter} />
