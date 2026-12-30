<script lang="ts">
	/**
	 * The way from an import's result to applying its credits: each side of it that holds any (`creditImportsOf`), as the
	 * credit feature's action, which draws nothing where there is nothing to apply. Named by its party when both sides show.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadImportCreditAction } from '#lib/features/credit/index.ts';
	import type { CreditImport } from '../workbook/workbook-land.ts';

	let { imports }: { imports: readonly CreditImport[] } = $props();
</script>

{#each imports as one (one.side + one.importId)}
	<LazyComponent
		load={loadImportCreditAction}
		props={{ side: one.side, importId: one.importId, named: imports.length > 1 }}
	/>
{/each}
