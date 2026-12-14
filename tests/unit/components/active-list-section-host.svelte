<script lang="ts">
	/** An ActiveListSection over a plain list, with an extra row action, for the ActiveListSection test. */
	import ActiveListSection from '#lib/components/data/ActiveListSection.svelte';
	import type { ActiveListRow } from '#lib/components/data/active-state.ts';
	import type { QueryLike } from '#lib/components/feedback/QueryState.svelte';
	import { Landmark } from '#lib/icons/index.ts';

	type Props = {
		query: QueryLike<ActiveListRow[]>;
		manage: boolean;
		addDisabled?: boolean;
		onAdd: () => void;
		onToggle: (row: ActiveListRow) => void;
		onChange: (row: ActiveListRow) => void;
	};
	let { query, manage, addDisabled, onAdd, onToggle, onChange }: Props = $props();
</script>

<ActiveListSection
	title="Bank accounts"
	data-testid="host"
	intro="Cheques are deposited into one of these."
	{query}
	noun="bank accounts"
	rows={(items) => items}
	{manage}
	addLabel="Add account"
	{addDisabled}
	{onAdd}
	{onToggle}
	empty={() => ({
		icon: Landmark,
		title: 'No bank account yet',
		description: 'Add the account you deposit cheques into.'
	})}
>
	{#snippet actions(row)}
		<button type="button" onclick={() => onChange(row)}>Change</button>
	{/snippet}
</ActiveListSection>
