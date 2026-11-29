<script lang="ts">
	/**
	 * Adds a returned batch: find the medicine, then choose which of its batches goes back (stock leaves one batch at a
	 * time, so a return names the batch). Only batches with stock on hand are offered. The picked batch goes to the form,
	 * which makes the line.
	 */
	import { createQuery } from '@tanstack/svelte-query';
	import { listBatches } from '#lib/features/inventory/index.ts';
	import { Select } from '#lib/components/form/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { purchaseKeys } from '../queries';
	import ItemAdder from './ItemAdder.svelte';

	export interface PickedBatch {
		productId: string;
		productName: string;
		batchId: string;
		batchNumber: string;
		onHand: number;
		/** what the batch cost per unit, in paise (the supplier's rate on the return) */
		costPaise: number;
	}

	let { onPick }: { onPick: (batch: PickedBatch) => void } = $props();

	let product = $state<{ id: string; name: string } | null>(null);
	const batches = createQuery(() => ({
		queryKey: [...purchaseKeys.all, 'batches-of', product?.id ?? ''],
		queryFn: async ({ signal }) =>
			product ? (await listBatches(product.id, { page_size: 100 }, signal)).items : [],
		enabled: product !== null
	}));
	const withStock = $derived((batches.data ?? []).filter((b) => b.quantity_on_hand > 0));

	function choose(batchId: string) {
		const b = withStock.find((x) => x.id === batchId);
		if (!b || !product) return;
		onPick({
			productId: product.id,
			productName: product.name,
			batchId: b.id,
			batchNumber: b.batch_number,
			onHand: b.quantity_on_hand,
			costPaise: b.purchase_price_paise
		});
		product = null;
	}
</script>

<div class="stack stack-tight">
	<ItemAdder
		kinds="product"
		label="Medicine to return"
		onPick={(item) => (product = { id: item.id, name: item.label })}
	/>
	{#if product}
		<Select
			label="Batch of {product.name}"
			placeholder={batches.isPending
				? 'Loading batches…'
				: withStock.length
					? 'Choose a batch'
					: 'No batch has stock'}
			options={withStock.map((b) => ({
				value: b.id,
				label: `${b.batch_number} · exp ${formatDate(b.expiry_date)} · ${b.quantity_on_hand} in stock`
			}))}
			bind:value={() => '', choose}
		/>
	{/if}
</div>
