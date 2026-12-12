<script lang="ts">
	/**
	 * BookImport: a whole company workbook (v1) imported in one upload, every sheet in link order, on the import pages'
	 * working sheet. Each workbook is its own `BookFlow`: Import another workbook starts a fresh one, so nothing of the
	 * last (its run, its result) leaks into the next. The company's own page (Settings → Import a workbook; an operator
	 * impersonates the company's admin); `may` is the sheets the person may import.
	 */
	import type { WorkbookSheetKey } from '../workbook/sheets.ts';
	import BookFlow from './BookFlow.svelte';

	type Props = {
		may: readonly WorkbookSheetKey[];
		back: { href: string; label: string };
	};
	let { may, back }: Props = $props();

	let round = $state(0);
</script>

{#key round}
	<BookFlow {may} {back} restarted={round > 0} onRestart={() => round++} />
{/key}
