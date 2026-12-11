<script lang="ts">
	/**
	 * A workbook kind's import page (suppliers in Purchase; medicines and batches in Stock; customers and open bills in
	 * Payments), shared by the five routes: each names its kind. The page (`WorkbookImport`, the kind and its wizard) is
	 * one lazy entry of the import area (`scripts/size/areas.mjs`), fetched as the page opens; nothing of it is on any
	 * app's first load.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { LoadingState } from '#lib/components/feedback/index.ts';
	import type { WorkbookKindKey } from '#lib/features/imports/index.ts';

	let { kind }: { kind: WorkbookKindKey } = $props();

	const workbookImportPage = () =>
		import('#lib/features/imports/workbook-app.ts').then((m) => ({ default: m.WorkbookImport }));
</script>

<LazyComponent load={workbookImportPage} props={{ kind }}>
	{#snippet fallback()}
		<LoadingState label="Loading the import" />
	{/snippet}
</LazyComponent>
