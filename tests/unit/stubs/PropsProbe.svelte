<!-- Stands in for a component the test does not mount: shows the data props it was given (primitives and plain objects), for the test to read. -->
<script lang="ts">
	let props: Record<string, unknown> = $props();
	const shown = $derived(
		Object.fromEntries(
			Object.entries(props).filter(
				([, v]) => ['string', 'number', 'boolean', 'object'].includes(typeof v) && v !== null
			)
		)
	);
</script>

<div data-probe={JSON.stringify(shown)}></div>
