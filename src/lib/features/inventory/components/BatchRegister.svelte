<script lang="ts">
	/** Every batch of every medicine (`/inventory/batches`): a row opens its medicine with that batch in view. */
	import ExportAction from '#lib/components/data/ExportAction.svelte';
	import { EXPORT_ACCESS } from '#lib/config/nav.ts';
	import { sheetFiles } from '#lib/hooks/use-export.svelte.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { page } from '$app/state';
	import { ListRow } from '#lib/components/data/index.ts';
	import { Badge } from '#lib/components/ui/index.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import { formatExpiryMonth } from '#lib/utils/expiry-month.ts';
	import { formatCount } from '#lib/utils/format.ts';
	import { batchRegisterList, exportBatches } from '../queries';
	import { BATCHES_LIST } from '../register-config';
	import { batchRegisterParams } from '../register-view-models';
	import type { BatchRegisterRow } from '../schemas';
	import { batchName, batchStatus } from '../view-models';
	import RegisterApp from './RegisterApp.svelte';

	let { id }: { id?: string } = $props();

	const listState = createListState(BATCHES_LIST);
	const batchParams = $derived(
		batchRegisterParams(listState.filters.filters, listState.search.value, listState.sort.value)
	);
	const batches = batchRegisterList(() => batchParams);
	listState.readBack(() => batches);

	// a link may name one medicine (`?product_id=`): no bar field holds it, so it shows as a chip
	const chips = $derived(
		listState.filters.filters.product_id
			? [
					{
						key: 'product_id',
						label: 'Medicine',
						value: batches.items[0]?.product_name ?? 'One medicine',
						onRemove: () => listState.filters.clearFilter('product_id')
					}
				]
			: []
	);
	const now = new Date();
	const open = (batch: BatchRegisterRow) =>
		batch.product_id === id && page.url.searchParams.get('batch') === batch.id;
</script>

{#snippet exportAction()}
	<ExportAction
		access={EXPORT_ACCESS.stock}
		caps={session.capabilities}
		inTenantContext={session.inTenantContext}
		files={sheetFiles('POST /v1/inventory/batches/export', (format) =>
			exportBatches(batchParams, format)
		)}
	/>
{/snippet}

{#snippet rowContent(batch: BatchRegisterRow, href: (b: BatchRegisterRow) => string)}
	{@const status = batchStatus(batch, now)}
	<ListRow href={href(batch)} current={open(batch)}>
		{#snippet title()}{batch.product_name}{/snippet}
		{#snippet sub()}{batchName(batch)}{batch.expiry_month
				? ` · expires ${formatExpiryMonth(batch.expiry_month)}`
				: ''}{/snippet}
		{#snippet amount()}
			<span class="flex flex-col items-end gap-0.5">
				<span>{formatCount(batch.quantity_on_hand)}</span>
				<Badge variant={status.variant} size="sm">{status.label}</Badge>
			</span>
		{/snippet}
	</ListRow>
{/snippet}

<RegisterApp
	view="batches"
	{id}
	rows={batches}
	{listState}
	columns={BATCHES_LIST.register ?? []}
	noun="batches"
	empty={{ title: 'No batches yet', description: 'Each batch of each medicine appears here.' }}
	noMatch={{ title: 'No batch matches', description: 'Change the filters or the batch number.' }}
	searchBox={{ label: 'Search batches', placeholder: 'Search by batch number' }}
	rowQuery={(batch) => ({ tab: 'all', batch: batch.id })}
	{chips}
	{rowContent}
	{exportAction}
/>
