<script lang="ts">
	import { page } from '$app/state';
	import { PeopleApp } from '#lib/features/operator/people/index.ts';
	import { createListSearch } from '#lib/hooks/index.ts';

	// the search text stays out of the URL; Back brings it back
	const search = createListSearch();
	export const snapshot = search.snapshot;
</script>

<svelte:head><title>People · LeadKart</title></svelte:head>

<PeopleApp id={page.params.id} {search} />
