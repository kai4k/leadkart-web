<script lang="ts">
	/**
	 * Adds a line: choose whether it is a medicine or a packing material (when the document takes both), then find it by
	 * typing. The picked item goes to the form, which makes its line; the box clears for the next one.
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import { Combobox, Select } from '#lib/components/form/index.ts';
	import { createItemPicker, type PickedItem } from '../item-picker.svelte';
	import { LINE_KINDS } from '../schemas';

	type Props = {
		/** which items the document may name */
		kinds?: 'both' | 'product' | 'material';
		label?: string;
		onPick: (item: PickedItem) => void;
	};
	let { kinds = 'both', label = 'Add an item', onPick }: Props = $props();

	let chosen = $state<'product' | 'material'>('product');
	const kind = $derived(kinds === 'both' ? chosen : kinds);
	const picker = createItemPicker(() => kind);

	function pick(id: string) {
		const item = picker.find(id);
		if (!item) return;
		onPick(item);
		picker.setQuery('');
	}
</script>

<div class="stack stack-tight">
	{#if kinds === 'both'}
		<Select
			label="Item type"
			options={LINE_KINDS}
			bind:value={
				() => chosen,
				(v) => {
					chosen = v === 'material' ? 'material' : 'product';
					picker.setQuery('');
				}
			}
		/>
	{/if}
	<Combobox
		{label}
		placeholder={kind === 'product' ? 'Search by name or SKU' : 'Search packing material'}
		options={picker.options}
		value=""
		onValueChange={pick}
		onInput={picker.setQuery}
		loading={picker.loading}
		emptyState={picker.emptyState}
	/>
	{#if picker.failed}
		<Alert variant="destructive">The search could not be completed. Try again.</Alert>
	{/if}
</div>
