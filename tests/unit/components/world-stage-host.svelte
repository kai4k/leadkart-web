<script lang="ts">
	import WorldName from '#lib/components/world/WorldName.svelte';
	import WorldStage from '#lib/components/world/WorldStage.svelte';

	let { label }: { label?: string } = $props();
</script>

<WorldStage width={540} height={212} {label}>
	<rect width="10" height="10" />
	{#snippet names()}
		<WorldName at={[10, 10]} text="Plant" />
	{/snippet}
</WorldStage>
