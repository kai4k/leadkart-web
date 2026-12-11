<script lang="ts" generics="Row">
	/**
	 * ImportWizard: a bulk import of one kind (team members…) from a spreadsheet, on one working sheet: Upload,
	 * Columns, Values, Review (Go's dry run, rows edited in place or left out), Done (the commit, chunk after chunk).
	 * Each import is its own `ImportFlow`: a new file after Done, or after Cancel import, starts with a fresh draft,
	 * checker and runner, so nothing of the last import (its id, its run) leaks into the next.
	 */
	import type { ImportWizardProps } from '../types.ts';
	import ImportFlow from './ImportFlow.svelte';

	let { kind, back, onDone, afterLinks, actions }: ImportWizardProps<Row> = $props();

	// the imports started here: each is a new flow (a new kind, as a page that swaps it, is one too)
	let run = $state(0);
</script>

{#key `${kind.key}:${run}`}
	<ImportFlow
		{kind}
		{back}
		{onDone}
		{afterLinks}
		{actions}
		restarted={run > 0}
		onRestart={() => run++}
	/>
{/key}
