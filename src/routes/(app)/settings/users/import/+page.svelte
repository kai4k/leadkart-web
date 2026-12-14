<script lang="ts">
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadImportWizard } from '#lib/features/imports/lazy.ts';
	import { loadTeamImport } from '#lib/features/users/lazy.ts';
</script>

<svelte:head><title>Import team · LeadKart</title></svelte:head>

<LazyPage
	load={() => loadTeamImport(loadImportWizard)}
	props={{ wizard: loadImportWizard }}
	noun="the team import"
/>
