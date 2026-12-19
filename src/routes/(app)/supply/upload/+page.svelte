<script lang="ts">
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadImportWizard } from '#lib/features/imports/lazy.ts';
	import { loadSupplyUpload } from '#lib/features/operator/supply/index.ts';
</script>

<svelte:head><title>Upload contacts · LeadKart</title></svelte:head>

<LazyPage
	load={() => loadSupplyUpload(loadImportWizard)}
	props={{ wizard: loadImportWizard }}
	noun="the contacts upload"
/>
