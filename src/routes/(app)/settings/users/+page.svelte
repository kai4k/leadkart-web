<script lang="ts">
	import { TeamApp } from '#lib/features/users/users-screens.ts';
	import { createListSearch } from '#lib/hooks/index.ts';
	import MemberHandoverPanels from './MemberHandoverPanels.svelte';
	import MemberHoldings from './MemberHoldings.svelte';

	// the search text stays out of the URL; Back brings it back
	const search = createListSearch();
	export const snapshot = search.snapshot;
</script>

<svelte:head><title>Team · LeadKart</title></svelte:head>

<TeamApp {search}>
	{#snippet handover(member)}<MemberHandoverPanels {...member} />{/snippet}
	{#snippet holdings(member)}<MemberHoldings {...member} />{/snippet}
</TeamApp>
