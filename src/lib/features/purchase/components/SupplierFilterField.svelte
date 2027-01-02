<script lang="ts">
	/** SupplierFilterField: a report's supplier filter (a `member` field of `FilterBar`), over the whole supplier list. */
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import { Combobox } from '#lib/components/form/index.ts';
	import { createSupplierPicker } from '../supplier-picker.svelte.ts';

	let { label, value, onValueChange, onName }: MemberFieldProps = $props();

	const picker = createSupplierPicker();
	// inactive ones stay: an old period has their bills
	const options = $derived(picker.rows.map((s) => ({ value: s.id, label: s.name })));
	const id = $derived(value[0] ?? '');
	$effect(() => {
		const name = options.find((o) => o.value === id)?.label;
		if (name) onName?.(id, name);
	});
</script>

<Combobox
	{label}
	placeholder="Type a name"
	{options}
	value={id}
	clearable
	onValueChange={(next) => onValueChange(next ? [next] : [])}
	onInput={picker.truncated ? picker.setQuery : undefined}
	loading={picker.isFetching}
/>
