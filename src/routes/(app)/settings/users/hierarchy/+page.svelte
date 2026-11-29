<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { HierarchyApp } from '#lib/features/users/index.ts';
	import MemberHandoverPanels from '../MemberHandoverPanels.svelte';
</script>

<svelte:head><title>{$_('pages.hierarchy.title')} · LeadKart</title></svelte:head>

<HierarchyApp>
	{#snippet handover(member)}<MemberHandoverPanels {...member} />{/snippet}
</HierarchyApp>
