<script lang="ts">
	/** Stands in for the feature's member field the FilterBar is handed (`member.component`): one pick, named. */
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';

	let { label, multiple, value, onValueChange, onName }: MemberFieldProps = $props();
</script>

<div data-testid="member-field" data-multiple={multiple}>
	<label for="member-stub">{label}</label>
	<input id="member-stub" type="hidden" />
	<span data-testid="member-value">{value.join(',')}</span>
	<button
		type="button"
		onclick={() => {
			onName?.('m-asha', 'Asha Rao');
			onValueChange(multiple ? [...value, 'm-asha'] : ['m-asha']);
		}}
	>
		Pick Asha
	</button>
</div>
