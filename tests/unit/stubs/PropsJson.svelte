<!-- Stands in for a lazily loaded component the test does not mount: shows every non-function prop as JSON. -->
<script lang="ts">
	let props: Record<string, unknown> = $props();
	const shown = $derived(
		JSON.parse(JSON.stringify(props, (_k, v) => (typeof v === 'function' ? undefined : v)))
	);
</script>

<div data-probe-json={JSON.stringify(shown)}></div>
