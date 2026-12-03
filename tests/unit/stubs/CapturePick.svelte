<script lang="ts">
	// Stands in for TypeaheadField: hands the test the field's `onPick`, so a test picks a record without a search, and
	// shows the field's error as the field would.
	let { onPick, error }: { onPick: (value: string) => void; error?: string | null } = $props();
	$effect(() => {
		(globalThis as { __pick?: unknown }).__pick = onPick;
	});
</script>

{#if error}<p data-testid="pick-error">{error}</p>{/if}
