<script lang="ts">
	/**
	 * Adds a returned batch: find the medicine, then choose which of its batches goes back (stock leaves one batch at a
	 * time, so a return names the batch). Go sends back only units held back (quarantined) in Stock, so only batches with
	 * held units are offered, and no more than that many; the rest is held in Stock first. The picked batch goes to the
	 * form, which makes the line.
	 */
	import { resolve } from '$app/paths';
	import { createQuery } from '@tanstack/svelte-query';
	import { batchName, listBatchRegister } from '#lib/features/inventory/index.ts';
	import { Select } from '#lib/components/form/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { Alert } from '#lib/components/ui/index.ts';
	import { formatDate, plural } from '#lib/utils/format.ts';
	import { purchaseKeys } from '../queries';
	import ItemAdder from './ItemAdder.svelte';

	export interface PickedBatch {
		productId: string;
		productName: string;
		hsn?: string;
		gstRateBps?: number;
		batchId: string;
		batchNumber: string;
		/** the units held back in this batch: the most that can go back */
		held: number;
		/** what the batch cost per unit, in paise (the supplier's rate on the return); null when an import left it out */
		costPaise: number | null;
	}

	let { onPick }: { onPick: (batch: PickedBatch) => void } = $props();

	let product = $state<{ id: string; name: string; hsn?: string; gstRateBps?: number } | null>(
		null
	);
	// Go narrows to the held-back batches, so none is lost behind a page of the others
	const batches = createQuery(() => ({
		queryKey: [...purchaseKeys.all, 'batches-of', product?.id ?? ''],
		queryFn: ({ signal }) =>
			listBatchRegister({ product_id: product?.id, status: 'quarantined', page_size: 200 }, signal),
		enabled: product !== null
	}));
	const held = $derived(batches.data?.items ?? []);

	function choose(batchId: string) {
		const b = held.find((x) => x.id === batchId);
		if (!b || !product) return;
		onPick({
			productId: product.id,
			productName: product.name,
			hsn: product.hsn,
			gstRateBps: product.gstRateBps,
			batchId: b.id,
			batchNumber: batchName(b),
			held: b.quantity_quarantined,
			costPaise: b.purchase_price_paise ?? null
		});
		product = null;
	}
</script>

<div class="stack stack-tight">
	<ItemAdder
		kinds="product"
		label="Medicine to return"
		onPick={(item) =>
			(product = { id: item.id, name: item.label, hsn: item.hsn, gstRateBps: item.gstRateBps })}
	/>
	{#if product}
		{@const picked = product}
		<QueryState query={batches} noun="batches held back">
			{#snippet children()}
				<Select
					label="Batch of {picked.name}"
					placeholder={held.length ? 'Choose a batch' : 'No units are held back'}
					options={held.map((b) => ({
						value: b.id,
						label: `${batchName(b)} · exp ${formatDate(b.expiry_date)} · ${b.quantity_quarantined} held back`
					}))}
					bind:value={() => '', choose}
				/>
				{#if batches.data?.has_more}
					<Alert variant="info">
						Only the first {plural(held.length, 'batch is', 'batches are')} listed: this medicine has
						more held back.
					</Alert>
				{/if}
				{#if held.length === 0}
					<Alert variant="info">
						Only units held back in Stock can be sent back to the supplier.
						<a
							class="underline"
							href={resolve('/(app)/inventory/[view=stockview]/[[id=uuid]]', {
								view: 'medicines',
								id: picked.id
							})}
						>
							Hold the units back in Stock
						</a>, then return them here.
					</Alert>
				{/if}
			{/snippet}
		</QueryState>
	{/if}
</div>
