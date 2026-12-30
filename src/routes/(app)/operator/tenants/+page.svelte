<script lang="ts">
	import { CompaniesApp } from '#lib/features/operator/tenants/operator-tenants-screens.ts';
	import { createListSearch } from '#lib/hooks/index.ts';

	// the search text stays out of the URL; Back brings it back
	const search = createListSearch();
	export const snapshot = search.snapshot;
</script>

<svelte:head><title>Companies · LeadKart</title></svelte:head>

<CompaniesApp {search} />
