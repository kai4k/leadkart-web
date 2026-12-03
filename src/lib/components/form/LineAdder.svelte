<script lang="ts">
	/**
	 * LineAdder: adds a line of another document to a form's lines (a credit note's invoice lines, a return's bill lines).
	 * The line is chosen in a select and added by the Add button. Choosing alone never adds: a closed native select
	 * changes its value on each arrow key or typed letter (Windows, Linux), so a select that added on change would add
	 * every line passed on the way. The caller offers only the lines not added yet; the choice clears once added.
	 *
	 * One piece for every "add a line of the other document": a second form that needs it uses it, it is not copied.
	 */
	import { Button } from '#lib/components/ui/button/index.ts';
	import Select, { type SelectOption } from './Select.svelte';

	type Props = {
		label: string;
		placeholder: string;
		options: ReadonlyArray<SelectOption>;
		/** nothing can be added yet (the other document is not chosen or not read) */
		disabled?: boolean;
		/** the value of the line chosen */
		onAdd: (value: string) => void;
	};
	let { label, placeholder, options, disabled = false, onAdd }: Props = $props();

	let picked = $state('');

	function add() {
		if (!picked) return;
		const value = picked;
		picked = '';
		onAdd(value);
	}
</script>

<div class="flex items-end gap-2" data-slot="line-adder">
	<Select class="min-w-0 flex-1" {label} {placeholder} {options} {disabled} bind:value={picked} />
	<Button variant="secondary" disabled={disabled || !picked} onclick={add}>Add</Button>
</div>
