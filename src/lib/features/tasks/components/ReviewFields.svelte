<script lang="ts">
	/** Whether a task needs a manager's review before it counts as done, and who reviews it. */
	import { Combobox } from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import { createMemberPicker } from '#lib/features/users/index.ts';

	type Props = { required: boolean; reviewer: string; canPick: boolean };
	let { required = $bindable(), reviewer = $bindable(), canPick }: Props = $props();

	const picker = createMemberPicker('task');
</script>

<Switch label="Needs review" checked={required} onCheckedChange={(on) => (required = on)} />
{#if required && canPick}
	<Combobox
		label="Reviewer (optional)"
		name="reviewer_membership_id"
		placeholder="Blank: assigner or manager"
		options={picker.options}
		value={reviewer}
		onValueChange={(v) => (reviewer = v)}
		onInput={(q) => picker.setQuery(q)}
		loading={picker.loading}
		emptyState={picker.emptyState}
	/>
{/if}
