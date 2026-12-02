<!-- Stands in for a component the test does not mount: shows the primitive props it was given, for the test to read. -->
<script lang="ts">
	let props: Record<string, unknown> = $props();
	const shown = $derived(
		Object.fromEntries(
			Object.entries(props).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v))
		)
	);
</script>

<div data-probe={JSON.stringify(shown)}></div>
