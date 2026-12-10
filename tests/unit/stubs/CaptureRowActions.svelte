<!-- Stands in for RowActionsMenu: each action is a plain button named by the row, so a test chooses one without a menu. -->
<script lang="ts">
	let {
		label,
		actions
	}: { label: string; actions: Array<{ id: string; label: string; onSelect?: () => void }> } =
		$props();
</script>

{#each actions as a (a.id)}
	<button type="button" data-row={label} data-action={a.id} onclick={() => a.onSelect?.()}>
		{a.label}
	</button>
{/each}
