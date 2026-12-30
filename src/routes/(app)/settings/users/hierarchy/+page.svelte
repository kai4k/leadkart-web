<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { HierarchyApp } from '#lib/features/users/users-screens.ts';
	import MemberHandoverPanels from '../MemberHandoverPanels.svelte';
	import MemberHoldings from '../MemberHoldings.svelte';
</script>

<svelte:head><title>{$_('pages.hierarchy.title')} · LeadKart</title></svelte:head>

<HierarchyApp>
	{#snippet handover(member)}<MemberHandoverPanels {...member} />{/snippet}
	{#snippet holdings(member)}<MemberHoldings {...member} />{/snippet}
</HierarchyApp>
