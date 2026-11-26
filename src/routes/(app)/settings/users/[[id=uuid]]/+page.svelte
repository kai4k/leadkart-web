<script lang="ts">
	import { page } from '$app/state';
	import { TeamApp } from '#lib/features/users/index.ts';
	import { createListSearch } from '#lib/hooks/index.ts';

	// the search text stays out of the URL; Back brings it back
	const search = createListSearch();
	export const snapshot = search.snapshot;
</script>

<svelte:head><title>Team · LeadKart</title></svelte:head>

<TeamApp id={page.params.id} {search} />
