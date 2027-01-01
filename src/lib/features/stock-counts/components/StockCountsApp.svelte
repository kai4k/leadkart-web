<script lang="ts">
	/**
	 * Stock counts (`/inventory/counts/{id?}`): every count, newest first, and one beside it. Starting one lists every
	 * batch; Go allows one unfinished count at a time.
	 */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { ListPane, ListRow } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Alert, Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { Package } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { startStockCountMutation, stockCountList } from '../queries';
	import { stockCountRow } from '../view-models';
	import StockCountDetail from './StockCountDetail.svelte';

	import type { ComponentProps } from 'svelte';

	// Stock's views are Stock's own (the route passes them: one feature never reads another's internals).
	let { id, nav: views }: { id?: string; nav: ComponentProps<typeof SectionNav> } = $props();

	const counts = stockCountList();
	const start = startStockCountMutation();

	const openPath = (countId?: string) =>
		resolve('/(app)/inventory/counts/[[id=uuid]]', { id: countId });
	const selection = createPaneSelection('count', { id: () => id, path: openPath });

	async function startCount() {
		const made = await start.mutateAsync(undefined).catch(() => null);
		// not-a-guard: opens the count just started
		if (made) await goto(openPath(made.id)); // lint-allow navigation-without-resolve -- openPath resolves it
	}
</script>

<svelte:head><title>Stock counts · LeadKart</title></svelte:head>
<PageHeader title="Stock">
	{#snippet actions()}
		{#if session.canAny(P.inventoryStockManage)}
			<Button loading={start.isPending} onclick={startCount}>Start a count</Button>
		{/if}
	{/snippet}
</PageHeader>

{#if start.error}
	<Alert variant="tray" tone="danger">
		{describeError(start.error, {
			fallback: 'The count could not be started. Try again.',
			status: { 409: 'A count is already open. Finish or cancel it first.' }
		})}
	</Alert>
{/if}

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Stock count">
		{#snippet nav()}<SectionNav {...views} />{/snippet}

		{#snippet list()}
			<ListPane
				list={counts}
				app="stock"
				title="Stock counts"
				noun="counts"
				testId="stock-counts-list"
				rowKey={(c) => c.id}
				empty={{ title: 'No counts yet', description: 'Start one to check the shelves.' }}
			>
				{#snippet row(count)}
					{@const r = stockCountRow(count)}
					<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet meta()}{r.meta}{/snippet}
						{#snippet amount()}<Badge variant={r.stateVariant} size="sm">
								{r.stateLabel}
							</Badge>{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<StockCountDetail {id} />{/key}
			{:else}
				<EmptyState icon={Package} title="Pick a count" description="Its batches open here." />
			{/if}
		{/snippet}
	</AppFrame>
</div>
