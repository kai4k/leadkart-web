<script lang="ts">
	/**
	 * MoneyCell: the editable money cell of a `DataTable` (a target, a limit, a price): a whole-rupee field whose
	 * value is integer paise, as the API speaks it. The field is named by `label` (the row it is in) for a screen
	 * reader; an empty field is `null` ("none set"). Typed text that is not an amount stays as typed and says so
	 * (`NumberInput`'s rule); the cell never rewrites it.
	 */
	import NumberInput from '#lib/components/form/NumberInput.svelte';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';

	type Props = {
		/** integer paise, `null` when nothing is set */
		value: number | null;
		/** every change, as integer paise or `null` */
		onChange: (paise: number | null) => void;
		/** names the field: the row ("Asha Rao") */
		label: string;
		placeholder?: string;
		disabled?: boolean;
		min?: number;
		step?: number;
	};
	let {
		value,
		onChange,
		label,
		placeholder = 'None',
		disabled = false,
		min = 0,
		step = 1000
	}: Props = $props();

	const rupees = $derived(value === null ? null : paiseToRupees(value));
</script>

<div data-slot="money-cell" class="min-w-36">
	<NumberInput
		bind:value={
			() => rupees, (v) => onChange(v === null || !Number.isFinite(v) ? null : rupeesToPaise(v))
		}
		{label}
		srLabel
		prefix="₹"
		{min}
		{step}
		{placeholder}
		{disabled}
	/>
</div>
