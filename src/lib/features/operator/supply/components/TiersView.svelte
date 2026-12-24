<script lang="ts">
	/** What each tier sells a lead as. Read by a verifier; changed only by who manages the catalogue. */
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Button, EmptyState } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { Truck } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { discountRuleQuery, tiersQuery } from '../queries';
	import type { DiscountRule, Tier } from '../schemas';
	import { DISCOUNT_NOTE, discountSummary, TIER_NOTE, tierRow } from '../view-models';
	import { canEditTiers, canReadTiers, SUPPLY_NAV_LABEL, supplySectionViews } from '../views';
	import EditDiscountDialog from './EditDiscountDialog.svelte';
	import EditTierDialog from './EditTierDialog.svelte';

	const readable = $derived(canReadTiers(session.canAny));
	const editable = $derived(canEditTiers(session.canAny));
	const views = $derived(supplySectionViews(session.canAny));
	const tiers = tiersQuery(() => canReadTiers(session.canAny));

	let editing = $state<Tier>();
	const discount = discountRuleQuery(() => canEditTiers(session.canAny));
	let editingDiscount = $state<DiscountRule>();

	const columns: DataTableColumn<Tier>[] = $derived([
		{ id: 'tier', header: 'Tier', accessor: (t) => tierRow(t).name, primary: true },
		{ id: 'limit', header: 'Sale limit', accessor: (t) => tierRow(t).saleLimit, align: 'end' },
		{ id: 'price', header: 'Price', accessor: (t) => tierRow(t).price, align: 'end' },
		{ id: 'changed', header: 'Changed', accessor: (t) => tierRow(t).changed, hideBelow: 'md' },
		...(editable ? [{ id: 'edit', header: 'Edit', cell: edit, align: 'end' as const }] : [])
	]);
</script>

{#snippet edit(t: Tier)}
	<Button
		variant="ghost"
		size="sm"
		aria-label={`Edit ${tierRow(t).name}`}
		onclick={() => (editing = t)}
	>
		Edit
	</Button>
{/snippet}

<svelte:head><title>Supply · LeadKart</title></svelte:head>
<PageHeader title="Tiers" />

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
				<div class="flex flex-col gap-4 p-4" data-testid="tiers-view">
					<p class="body-sm text-muted-foreground">{TIER_NOTE}</p>
					<QueryState query={tiers} noun="tiers">
						{#snippet children(rows)}
							<DataTable
								{columns}
								data={rows}
								getRowId={(t) => t.code}
								noun="tiers"
								caption="Tiers"
							/>
						{/snippet}
					</QueryState>
					{#if editable}
						<QueryState query={discount} noun="discount rule">
							{#snippet children(rule)}
								<div class="flex flex-wrap items-center justify-between gap-2">
									<div>
										<p class="body-sm">{discountSummary(rule)}</p>
										<p class="body-sm text-muted-foreground">{DISCOUNT_NOTE}</p>
									</div>
									<Button variant="ghost" size="sm" onclick={() => (editingDiscount = rule)}>
										Edit discount
									</Button>
								</div>
							{/snippet}
						</QueryState>
					{/if}
				</div>
			{/snippet}
		</AppFrame>
	{/if}
</div>

{#if editing}
	{#key editing.code}
		<EditTierDialog tier={editing} open onClose={() => (editing = undefined)} />
	{/key}
{/if}

{#if editingDiscount}
	<EditDiscountDialog rule={editingDiscount} open onClose={() => (editingDiscount = undefined)} />
{/if}
