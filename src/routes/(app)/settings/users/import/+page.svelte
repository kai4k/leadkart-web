<script lang="ts">
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { importWizard, teamImportPage } from '../../../team-import.ts';
</script>

<svelte:head><title>Import team · LeadKart</title></svelte:head>

<LazyComponent load={teamImportPage} props={{ wizard: importWizard }} />
