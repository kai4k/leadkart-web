<script lang="ts">
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadWorkbookImport } from '#lib/features/imports/lazy.ts';
</script>

<svelte:head><title>Import medicines · LeadKart</title></svelte:head>

<LazyPage load={loadWorkbookImport} props={{ kind: 'products' }} noun="the import" />
