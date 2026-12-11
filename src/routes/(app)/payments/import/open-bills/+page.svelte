<script lang="ts">
	import LazyPage from '#lib/components/layout/LazyPage.svelte';
	import { loadWorkbookImport } from '#lib/features/imports/lazy.ts';
</script>

<svelte:head><title>Import open bills · LeadKart</title></svelte:head>

<LazyPage load={loadWorkbookImport} props={{ kind: 'opening_bills' }} noun="the import" />
