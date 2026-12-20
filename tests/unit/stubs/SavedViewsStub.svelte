<!-- Stands in for SavedViewsMenu where no query client is mounted: says which list's views it would offer. -->
<script lang="ts">
	let { list }: { list: { config: { key: string } } } = $props();
</script>

<span data-testid="saved-views-stub">{list.config.key}</span>
