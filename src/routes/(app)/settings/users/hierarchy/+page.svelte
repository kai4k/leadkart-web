<script lang="ts">
	import { HierarchyApp } from '#lib/features/users/index.ts';
	import MemberHandoverPanels from '../MemberHandoverPanels.svelte';
</script>

<HierarchyApp>
	{#snippet handover(member)}<MemberHandoverPanels {...member} />{/snippet}
</HierarchyApp>
