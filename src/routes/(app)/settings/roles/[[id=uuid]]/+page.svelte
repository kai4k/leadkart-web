<script lang="ts">
	import { page } from '$app/state';
	import { RolesApp } from '#lib/features/roles/roles-screens.ts';
	import { createListSearch } from '#lib/hooks/index.ts';

	// the search text stays out of the URL; Back brings it back
	const search = createListSearch();
	export const snapshot = search.snapshot;
</script>

<svelte:head><title>Roles · LeadKart</title></svelte:head>

<RolesApp id={page.params.id} {search} />
