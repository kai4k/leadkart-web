<!-- src/lib/components/data/OwnerField.svelte -->
<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { Combobox, type ComboboxOption } from '#lib/components/form/index.ts';
	import { Alert } from '#lib/components/ui/index.ts';

	/**
	 * OwnerField: the "pick a member" field of every hand-over surface (a lead or task transfer, the reports of a
	 * leaver, the receiver of a deactivated member's work). A typeahead over the members Go would accept, with the
	 * one banner when the search itself failed. The surface owns the value; the picker (`createMemberPicker`,
	 * `createDirectoryPicker`) owns what is typed and what is offered.
	 */
	type Props = {
		label: string;
		name: string;
		value: string;
		onValueChange: (value: string) => void;
		picker: {
			setQuery: (q: string) => void;
			options: ComboboxOption[];
			loading: boolean;
			failed: boolean;
			emptyState: string;
		};
		placeholder?: string;
		hint?: string;
		error?: string | null;
		required?: boolean;
		clearable?: boolean;
	};
	let {
		label,
		name,
		value,
		onValueChange,
		picker,
		placeholder = $_('common.typeAName'),
		hint,
		error,
		required = false,
		clearable = false
	}: Props = $props();
</script>

<Combobox
	{label}
	{name}
	{placeholder}
	options={picker.options}
	{value}
	{onValueChange}
	onInput={picker.setQuery}
	loading={picker.loading}
	emptyState={picker.emptyState}
	{required}
	{clearable}
	{error}
	{hint}
/>
{#if picker.failed}
	<Alert variant="destructive">{$_('common.transfer.searchFailed')}</Alert>
{/if}
