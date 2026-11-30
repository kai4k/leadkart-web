<script lang="ts">
	/** The bell with a count the test moves: `drive(set)` hands the test its setter (count, and whether it was read). */
	import BellButton from '#lib/layouts/BellButton.svelte';

	let { drive }: { drive: (set: (count: number, ready?: boolean) => void) => void } = $props();

	let count = $state(0);
	let ready = $state(false);
	// svelte-ignore state_referenced_locally
	drive((c, r = true) => {
		count = c;
		ready = r;
	});
</script>

<BellButton {count} {ready}><span>body</span></BellButton>
