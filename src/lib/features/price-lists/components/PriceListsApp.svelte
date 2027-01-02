<script lang="ts">
	/**
	 * The Price lists screen of the Orders app, and one list beside it. The tier filter is in the URL. A person with
	 * `orders.price_lists.write` makes and changes lists.
	 */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow, ListToolbar, StatusChips } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { orderSectionViews } from '#lib/features/orders/index.ts';
	import { createPaneSelection, createUrlFilters, listQuery } from '#lib/hooks/index.ts';
	import { Icon, Plus, Tag } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { priceListsList } from '../queries';
	import {
		audienceText,
		isPriceListTier,
		periodText,
		PRICE_LIST_STATUS,
		PRICE_TIERS
	} from '../view-models';
	import PriceListDetail from './PriceListDetail.svelte';
	import PriceListFormSheet from './PriceListFormSheet.svelte';

	let { id }: { id?: string } = $props();

	const filters = createUrlFilters<{ tier: string | undefined }>(
		{ tier: { type: 'string', label: 'Tier' } },
		{ accept: { tier: isPriceListTier } }
	);
	const tier = $derived(filters.filters.tier);
	const lists = priceListsList(() => ({ tier: isPriceListTier(tier) ? tier : undefined }));
	const tierOptions = Object.entries(PRICE_TIERS).map(([value, label]) => ({ value, label }));

	const openPath = (listId?: string) =>
		`${resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'price-lists', id: listId })}${listQuery()}`;
	const selection = createPaneSelection('price-list', { id: () => id, path: openPath });
	const mayWrite = $derived(session.canAny(P.ordersPriceListsWrite));
	let creating = $state(false);

	function openCreated(listId: string): void {
		// lint-allow navigation-without-resolve -- openPath resolves it
		void goto(openPath(listId)); // not-a-guard: opens the list just created
	}
</script>

<svelte:head><title>Price lists · LeadKart</title></svelte:head>
<PageHeader title="Price lists">
	{#snippet actions()}
		{#if mayWrite}
			<Button size="sm" onclick={() => (creating = true)}>
				<Icon icon={Plus} size="xs" /> New price list
			</Button>
		{/if}
	{/snippet}
</PageHeader>

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Price list">
		{#snippet nav()}<SectionNav items={orderSectionViews()} label="Orders views" />{/snippet}

		{#snippet list()}
			<ListPane
				list={lists}
				app="orders"
				title="Price lists"
				noun="price lists"
				testId="price-lists"
				rowKey={(l) => l.id}
				empty={tier
					? { title: 'No price list matches', description: 'Try another tier.' }
					: { title: 'No price lists yet', description: 'PTR, PTS and party rates show here.' }}
			>
				{#snippet toolbar()}
					<ListToolbar>
						{#snippet status()}
							<StatusChips
								label="Filter price lists by tier"
								options={tierOptions}
								value={tier ?? null}
								onChange={(v) => filters.setFilter('tier', v ?? undefined)}
							/>
						{/snippet}
					</ListToolbar>
				{/snippet}
				{#snippet row(priceList)}
					<ListRow
						href={openPath(priceList.id)}
						onclick={selection.linkClick(priceList.id)}
						current={priceList.id === id}
					>
						{#snippet title()}{priceList.name}{/snippet}
						{#snippet sub()}{audienceText(priceList)}{/snippet}
						{#snippet meta()}{periodText(priceList)}{/snippet}
						{#snippet amount()}
							<Badge variant={PRICE_LIST_STATUS[priceList.display_status].variant} size="sm">
								{PRICE_LIST_STATUS[priceList.display_status].label}
							</Badge>
						{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<PriceListDetail {id} onCopied={openCreated} />{/key}
			{:else}
				<EmptyState
					icon={Tag}
					title="Pick a price list"
					description="Its dates and rates open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#if mayWrite}
	<PriceListFormSheet
		bind:open={creating}
		onOpenChange={(o) => (creating = o)}
		onCreated={openCreated}
	/>
{/if}
