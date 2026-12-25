<script lang="ts">
	/**
	 * CustomerFilterField: a report's customer filter (a `member` field of `FilterBar`): the lead typeahead of the money
	 * forms. The value is the lead id, kept in page state (never the URL, CLAUDE.md rule 10).
	 */
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import { Combobox } from '#lib/components/form/index.ts';
	import { createLeadPicker } from '../lead-picker.svelte.ts';
	import { leadDetailQuery } from '../queries';

	let { label, value, onValueChange, onName }: MemberFieldProps = $props();

	const picker = createLeadPicker();
	const id = $derived(value[0] ?? '');
	// Back restores the id only: the box reads its name again
	const picked = leadDetailQuery(() => id);
	$effect(() => {
		if (picked.data) onName?.(picked.data.id, picked.data.contact_name);
	});

	function pick(next: string) {
		const option = picker.options.find((o) => o.value === next);
		if (option) onName?.(next, option.label);
		onValueChange(next ? [next] : []);
	}
</script>

<Combobox
	{label}
	placeholder="Type a name"
	options={picker.options}
	value={id}
	selectedLabel={id ? picked.data?.contact_name : undefined}
	clearable
	onValueChange={pick}
	onInput={(q) => picker.setQuery(q)}
	loading={picker.loading}
	emptyState={picker.emptyState}
/>
