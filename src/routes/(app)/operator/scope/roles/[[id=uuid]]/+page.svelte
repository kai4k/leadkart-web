<script lang="ts">
	import { page } from '$app/state';
	import { plainTitle } from '#lib/utils/page-title.ts';
	import { RolesApp } from '#lib/features/roles/roles-screens.ts';
	import { createListSearch } from '#lib/hooks/index.ts';
	import ScopeSectionNav from '../../ScopeSectionNav.svelte';
	import type { LayoutData } from '../../$types';

	let { data }: { data: LayoutData } = $props();

	// the search text stays out of the URL; Back brings it back
	const search = createListSearch();
	export const snapshot = search.snapshot;
</script>

<svelte:head><title>Roles · {plainTitle(data.tenant.display_name)} · LeadKart</title></svelte:head>

<RolesApp id={page.params.id} {search} scope="operator">
	{#snippet nav()}<ScopeSectionNav />{/snippet}
</RolesApp>
