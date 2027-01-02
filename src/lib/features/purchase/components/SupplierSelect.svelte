<script lang="ts">
	/**
	 * The supplier a document is with: a list of the company's active suppliers (a company has tens, not thousands, so the
	 * whole list is one read and a plain select is quickest on a phone; past the 500 Go lists, a typed search instead).
	 * Every kind is offered: the job worker is often the contract manufacturer itself.
	 */
	import { Combobox, Select } from '#lib/components/form/index.ts';
	import { createSupplierPicker } from '../supplier-picker.svelte.ts';

	type Props = {
		value: string;
		onChange: (id: string) => void;
		label?: string;
		error?: string | null;
		disabled?: boolean;
		required?: boolean;
	};
	let {
		value,
		onChange,
		label = 'Supplier',
		error,
		disabled = false,
		required = true
	}: Props = $props();

	const picker = createSupplierPicker();
	const choices = $derived(
		picker.rows
			.filter((s) => s.is_active || s.id === value)
			.map((s) => ({ value: s.id, label: s.name }))
	);
</script>

{#if picker.truncated}
	<Combobox
		{label}
		name="supplier_id"
		placeholder="Type a name"
		options={choices}
		{value}
		onValueChange={onChange}
		onInput={picker.setQuery}
		loading={picker.isFetching}
		{error}
		{disabled}
		{required}
	/>
{:else}
	<Select
		{label}
		name="supplier_id"
		placeholder={picker.isPending ? 'Loading suppliers…' : 'Choose a supplier'}
		options={choices}
		bind:value={() => value, (v) => onChange(v)}
		{error}
		{disabled}
		{required}
	/>
{/if}
