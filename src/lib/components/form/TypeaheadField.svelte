<script lang="ts">
	/**
	 * TypeaheadField: a "type to find a record" Combobox over a `createTypeahead` picker (`#lib/hooks`), with the one line
	 * that says the search failed. The member, lead, product and item pickers all draw it; each page only says what the
	 * picker searches and what happens when a row is chosen.
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import Combobox, { type ComboboxOption } from './Combobox.svelte';

	/** What the field reads of a picker (`createTypeahead` and the Purchase item picker satisfy it). */
	interface PickerLike {
		readonly options: ReadonlyArray<ComboboxOption>;
		readonly loading: boolean;
		readonly failed: boolean;
		readonly emptyState: string;
		setQuery(q: string): void;
	}

	type Props = {
		picker: PickerLike;
		label: string;
		placeholder?: string;
		/** the chosen option's value; leave unset for a field that only adds (it clears for the next one) */
		value?: string;
		onPick: (value: string) => void;
		name?: string;
		required?: boolean;
		error?: string | null;
		/** said under the field when the search fails */
		failedText?: string;
	};
	let {
		picker,
		label,
		placeholder,
		value = '',
		onPick,
		name,
		required,
		error,
		failedText = 'The search could not be completed. Try again.'
	}: Props = $props();
</script>

<Combobox
	{label}
	{name}
	{placeholder}
	{required}
	{error}
	options={picker.options}
	{value}
	onValueChange={onPick}
	onInput={picker.setQuery}
	loading={picker.loading}
	emptyState={picker.emptyState}
/>
{#if picker.failed}
	<Alert variant="destructive">{failedText}</Alert>
{/if}
