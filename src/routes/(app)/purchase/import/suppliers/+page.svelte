<script lang="ts">
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadWorkbookImport } from '#lib/features/imports/lazy.ts';
</script>

<svelte:head><title>Import suppliers · LeadKart</title></svelte:head>

<LazyPage load={loadWorkbookImport} props={{ kind: 'suppliers' }} noun="the import" />
