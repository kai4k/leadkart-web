<script lang="ts">
	// Stands in for CreateUserDrawer: hands the test the drawer's `onReturning` (absent when the page offers none), so a
	// test takes the "Find them in Team" way out without a Go refusal.
	let { onReturning }: { onReturning?: (membershipId: string) => void } = $props();
	$effect(() => {
		(globalThis as { __returning?: unknown }).__returning = onReturning;
	});
</script>
