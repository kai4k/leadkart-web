<script lang="ts">
	/**
	 * The batches of a medicine as a table. `fefo` is the order stock is sold in (the soonest last sale day first, only
	 * batches that hold sellable stock); `all` is every live batch, with those past their last sale day on request. A
	 * row's menu changes that batch's stock, fills what an import left out (fill-only), corrects a typing mistake before
	 * its first use, blocks (recalls) it from sale or unblocks it, or opens its ledger. Quantities
	 * are Go's; nothing is summed here.
	 */
	import { page } from '$app/state';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import RowActionsMenu from '#lib/components/data/RowActionsMenu.svelte';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import {
		ArrowLeftRight,
		Ban,
		CircleCheck,
		ClipboardCheck,
		Edit,
		Layers,
		ScrollText
	} from '#lib/icons/index.ts';
	import { batchLedger, batchesList, fefoBatchesQuery } from '../queries';
	import { formatExpiryMonth } from '#lib/utils/expiry-month.ts';
	import type { Batch, Product } from '../schemas';
	import {
		batchCorrectable,
		batchFillable,
		batchName,
		batchStatus,
		movementOptions
	} from '../view-models';
	import BlockBatchDialog from './BlockBatchDialog.svelte';
	import CorrectBatchSheet from './CorrectBatchSheet.svelte';
	import FillBatchSheet from './FillBatchSheet.svelte';
	import LedgerTable from './LedgerTable.svelte';
	import MoveStockDialog from './MoveStockDialog.svelte';

	type Props = {
		product: Product;
		mode: 'fefo' | 'all';
		canManage: boolean;
		canBlock: boolean;
		canUnblock: boolean;
	};
	let { product, mode, canManage, canBlock, canUnblock }: Props = $props();

	// a row of the Batches register opens the medicine with its batch in view, expired or not
	const picked = $derived(page.url.searchParams.get('batch'));
	let showExpired = $state(Boolean(page.url.searchParams.get('batch')));
	const fefo = fefoBatchesQuery(
		() => product.id,
		() => mode === 'fefo'
	);
	const all = batchesList(
		() => product.id,
		() => showExpired,
		() => mode === 'all'
	);

	// the dialogs outlive a close (their own exit); the batch they are about stays until another is chosen
	let moving = $state<Batch>();
	let movingOpen = $state(false);
	let filling = $state<Batch>();
	let fillingOpen = $state(false);
	let correcting = $state<Batch>();
	let correctingOpen = $state(false);
	let blocking = $state<Batch>();
	let blockingOpen = $state(false);
	let history = $state<Batch>();
	let historyOpen = $state(false);
	const ledger = batchLedger(
		() => history?.id ?? '',
		() => historyOpen
	);

	const now = new Date();

	function actions(batch: Batch) {
		return [
			...(canManage && movementOptions(batch).length > 0
				? [
						{
							id: 'move',
							label: 'Change stock',
							icon: ArrowLeftRight,
							onSelect: () => {
								moving = batch;
								movingOpen = true;
							}
						}
					]
				: []),
			...(canManage && batchFillable(batch)
				? [
						{
							id: 'fill',
							label: 'Fill in missing details',
							icon: ClipboardCheck,
							onSelect: () => {
								filling = batch;
								fillingOpen = true;
							}
						}
					]
				: []),
			...(canManage && batchCorrectable(batch)
				? [
						{
							id: 'correct',
							label: 'Correct details',
							icon: Edit,
							onSelect: () => {
								correcting = batch;
								correctingOpen = true;
							}
						}
					]
				: []),
			...((batch.blocked ? canUnblock : canBlock)
				? [
						{
							id: batch.blocked ? 'unblock' : 'block',
							label: batch.blocked ? 'Unblock' : 'Block (recall)',
							icon: batch.blocked ? CircleCheck : Ban,
							onSelect: () => {
								blocking = batch;
								blockingOpen = true;
							}
						}
					]
				: []),
			{
				id: 'history',
				label: 'Stock history',
				icon: ScrollText,
				onSelect: () => {
					history = batch;
					historyOpen = true;
				}
			}
		];
	}

	const columns: DataTableColumn<Batch>[] = [
		{
			id: 'number',
			header: 'Batch',
			accessor: batchName,
			primary: true,
			class: 'font-mono'
		},
		{
			id: 'expiry',
			header: 'Expires',
			accessor: (b) => (b.expiry_month ? formatExpiryMonth(b.expiry_month) : '—')
		},
		{
			id: 'available',
			header: 'Available',
			accessor: (b) => `${b.quantity_available} of ${b.quantity_on_hand}`,
			align: 'end',
			class: 'tabular-nums'
		},
		{ id: 'status', header: 'Status', cell: statusCell }
	];
</script>

{#snippet statusCell(batch: Batch)}
	{@const s = batchStatus(batch, now, product.expiry_alert_threshold_days)}
	<span class="inline-flex flex-wrap gap-1">
		<Badge variant={s.variant} size="sm">{s.label}</Badge>
		{#if batch.id === picked}
			<Badge variant="info" size="sm">From the register</Badge>
		{/if}
		{#if batch.missing_fields.length > 0}
			<Badge variant="warning" size="sm">Missing details</Badge>
		{/if}
		{#if batch.block_reason}
			<span class="text-muted-foreground text-sm">{batch.block_reason}</span>
		{/if}
	</span>
{/snippet}

{#snippet rowActions(batch: Batch)}
	<RowActionsMenu label={`batch ${batchName(batch)}`} actions={actions(batch)} />
{/snippet}

{#snippet empty()}
	<EmptyState
		icon={Layers}
		title={mode === 'fefo' ? 'Nothing to sell' : 'No batches yet'}
		description={mode === 'fefo'
			? 'No batch of this medicine holds sellable stock.'
			: 'Add a batch when stock arrives.'}
	/>
{/snippet}

{#if mode === 'fefo'}
	<DataTable
		{columns}
		data={fefo.data ?? []}
		getRowId={(b) => b.id}
		noun="batches"
		caption="Batches in the order they are sold"
		query={fefo}
		{rowActions}
		{empty}
	/>
{:else}
	<div class="mb-2 flex items-center gap-2">
		<Checkbox id="show-expired-{product.id}" bind:checked={showExpired} />
		<Label for="show-expired-{product.id}">Include batches past their last sale day</Label>
	</div>
	<DataTable
		{columns}
		data={all.items}
		getRowId={(b) => b.id}
		noun="batches"
		caption="Batches of this medicine"
		{rowActions}
		{empty}
		pagination={{ mode: 'cursor', list: all }}
	/>
{/if}

{#if moving}
	<MoveStockDialog bind:open={movingOpen} onOpenChange={(o) => (movingOpen = o)} batch={moving} />
{/if}

{#if filling}
	<FillBatchSheet
		bind:open={fillingOpen}
		onOpenChange={(o) => (fillingOpen = o)}
		productId={product.id}
		batch={filling}
	/>
{/if}

{#if correcting}
	<CorrectBatchSheet
		bind:open={correctingOpen}
		onOpenChange={(o) => (correctingOpen = o)}
		productId={product.id}
		batch={correcting}
	/>
{/if}

{#if blocking}
	<BlockBatchDialog
		bind:open={blockingOpen}
		onOpenChange={(o) => (blockingOpen = o)}
		productId={product.id}
		batch={blocking}
	/>
{/if}

<Dialog.Root bind:open={historyOpen}>
	<Dialog.Content size="lg">
		<Dialog.Header>
			<Dialog.Title>Stock history of batch {history ? batchName(history) : ''}</Dialog.Title>
			<Dialog.Description>Every change to this batch, newest first.</Dialog.Description>
		</Dialog.Header>
		<Dialog.Body>
			<LedgerTable list={ledger} caption="Stock history of this batch" />
		</Dialog.Body>
	</Dialog.Content>
</Dialog.Root>
