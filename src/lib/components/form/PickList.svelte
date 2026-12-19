<script lang="ts">
	/**
	 * PickList: several choices, taken one at a time from a searchable list. What is chosen shows under the field, each
	 * with its own Remove; the list offers only the rest. With `onInput` the parent searches, else the list filters
	 * itself. A group of checkboxes (`CheckboxGroup`) is for a handful; this is for people and places.
	 */
	import { Badge, Button } from '#lib/components/ui/index.ts';
	import Combobox from './Combobox.svelte';

	type Props = {
		label: string;
		/** The API field: a server error on it lands here. */
		name: string;
		options: ReadonlyArray<{ value: string; label: string }>;
		value: readonly string[];
		/** `added` is set when the change is a new pick. */
		onValueChange: (next: string[], added?: { value: string; label: string }) => void;
		/** The name of a chosen value (it may no longer be among the options). */
		labelOf: (value: string) => string;
		onInput?: (query: string) => void;
		loading?: boolean;
		emptyState?: string;
		placeholder?: string;
		hint?: string;
		error?: string | null;
		disabled?: boolean;
		/** `data-testid` of the list of what is chosen */
		testid?: string;
	};
	let {
		label,
		name,
		options,
		value,
		onValueChange,
		labelOf,
		onInput,
		loading = false,
		emptyState,
		placeholder,
		hint,
		error,
		disabled = false,
		testid
	}: Props = $props();

	// the field itself always reads empty: the choice goes to the list below it
	let current = $state('');

	function add(picked: string) {
		current = '';
		const option = options.find((o) => o.value === picked);
		if (!option || value.includes(picked)) return;
		onValueChange([...value, picked], option);
	}
</script>

<div class="stack stack-tight">
	<Combobox
		{label}
		{name}
		{placeholder}
		{hint}
		{error}
		{loading}
		{emptyState}
		{disabled}
		{onInput}
		options={options.filter((o) => !value.includes(o.value))}
		bind:value={current}
		onValueChange={add}
	/>
	{#if value.length > 0}
		<ul class="flex flex-wrap gap-2" data-testid={testid}>
			{#each value as id (id)}
				<li class="flex items-center gap-1">
					<Badge variant="neutral">{labelOf(id)}</Badge>
					<Button
						size="sm"
						variant="ghost"
						{disabled}
						aria-label={`Remove ${labelOf(id)}`}
						onclick={() => onValueChange(value.filter((other) => other !== id))}
					>
						Remove
					</Button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
