<script lang="ts">
	/**
	 * MemberPicks: several people who can be given leads, searched among those Go would accept (still with the company
	 * and within the caller's reach, `createMemberPicker`).
	 */
	import PickList from '#lib/components/form/PickList.svelte';
	import { createMemberPicker } from '#lib/features/users/index.ts';

	type Props = {
		label: string;
		name: string;
		value: readonly string[];
		onValueChange: (next: string[]) => void;
		/** the name of someone chosen before this field was opened */
		nameOf?: (id: string) => string;
		/** told the name of each person picked here (the caller's own sentences use it) */
		onPick?: (id: string, name: string) => void;
		hint?: string;
		error?: string | null;
		testid?: string;
	};
	let { label, name, value, onValueChange, nameOf, onPick, hint, error, testid }: Props = $props();

	const picker = createMemberPicker('lead', { activeOnly: true });
	let picked = $state<Record<string, string>>({});
	const labelOf = (id: string) => picked[id] ?? nameOf?.(id) ?? 'Team member';
</script>

<PickList
	{label}
	{name}
	{value}
	{labelOf}
	{hint}
	{error}
	{testid}
	placeholder="Type a name"
	options={picker.options}
	onInput={(q) => picker.setQuery(q)}
	loading={picker.loading}
	emptyState={picker.emptyState}
	onValueChange={(next, added) => {
		if (added) {
			picked[added.value] = added.label;
			onPick?.(added.value, added.label);
		}
		onValueChange(next);
	}}
/>
