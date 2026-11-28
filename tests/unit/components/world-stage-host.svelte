<script lang="ts">
	import WorldName from '#lib/components/world/WorldName.svelte';
	import WorldStage from '#lib/components/world/WorldStage.svelte';
</script>

<WorldStage width={540} height={212}>
	<rect width="10" height="10" />
	{#snippet names()}
		<WorldName at={[10, 10]} text="Plant" />
	{/snippet}
</WorldStage>
