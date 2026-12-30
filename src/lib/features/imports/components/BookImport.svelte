<script lang="ts">
	/**
	 * BookImport: a whole company workbook (v1) imported in one upload, every sheet in link order, on the import pages'
	 * working sheet. Each workbook is its own `BookFlow`: Import another workbook starts a fresh one, so nothing of the
	 * last (its run, its result) leaks into the next. The company's own page (Settings → Import a workbook; an operator
	 * impersonates the company's admin); `may` is the kinds the person may import.
	 */
	import type { BookSpec, WorkbookKindKey } from '../workbook/workbook-sheets.ts';
	import BookFlow from './BookFlow.svelte';

	type Props = {
		may: readonly WorkbookKindKey[];
		spec?: BookSpec;
		back: { href: string; label: string };
	};
	let { may, spec, back }: Props = $props();

	let round = $state(0);
</script>

{#key round}
	<BookFlow {may} {spec} {back} restarted={round > 0} onRestart={() => round++} />
{/key}
