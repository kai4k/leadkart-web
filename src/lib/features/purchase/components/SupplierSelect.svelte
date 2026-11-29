<script lang="ts">
	/**
	 * The supplier a document is with: a list of the company's active suppliers (a company has tens, not thousands, so the
	 * whole list is one read and a plain select is quickest on a phone). `kind` narrows it (a job worker is a packing or
	 * other supplier, never a manufacturer of medicines).
	 */
	import { Select } from '#lib/components/form/index.ts';
	import { supplierOptionsQuery } from '../queries';

	type Props = {
		value: string;
		onChange: (id: string) => void;
		label?: string;
		/** only suppliers of these kinds */
		kinds?: readonly string[];
		error?: string | null;
		disabled?: boolean;
		required?: boolean;
	};
	let {
		value,
		onChange,
		label = 'Supplier',
		kinds,
		error,
		disabled = false,
		required = true
	}: Props = $props();

	const options = supplierOptionsQuery();
	const choices = $derived(
		(options.data ?? [])
			.filter((s) => (s.is_active || s.id === value) && (!kinds || kinds.includes(s.kind)))
			.map((s) => ({ value: s.id, label: s.name }))
	);
</script>

<Select
	{label}
	name="supplier_id"
	placeholder={options.isPending ? 'Loading suppliers…' : 'Choose a supplier'}
	options={choices}
	bind:value={() => value, (v) => onChange(v)}
	{error}
	{disabled}
	{required}
/>
