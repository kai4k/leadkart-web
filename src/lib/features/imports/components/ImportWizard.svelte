<script lang="ts" generics="Row">
	/**
	 * ImportWizard: a bulk import of one kind (team members…) from a spreadsheet, on one working sheet: Upload,
	 * Columns, Values, Review (Go's dry run, rows edited in place or left out), Done (the commit, chunk after chunk).
	 * Each import is its own `ImportFlow`: a new file after Done, or after Cancel import, starts with a fresh draft,
	 * checker and runner, so nothing of the last import (its id, its run) leaks into the next.
	 */
	import type { Snippet } from 'svelte';
	import type { ImportKind } from '../types.ts';
	import ImportFlow from './ImportFlow.svelte';

	type Props = {
		kind: ImportKind<Row>;
		/** Where the page's back link goes (the list the kind fills). */
		back: { href: string; label: string };
		/** The import committed every chunk (`importId` is its line in the import log). */
		onDone?: (importId: string) => void;
		/** What the Done step offers after the counts (the kind's "Open the team"). */
		afterLinks?: Snippet<[{ importId: string }]>;
	};
	let { kind, back, onDone, afterLinks }: Props = $props();

	// the imports started here: each is a new flow (a new kind, as a page that swaps it, is one too)
	let run = $state(0);
</script>

{#key `${kind.key}:${run}`}
	<ImportFlow {kind} {back} {onDone} {afterLinks} restarted={run > 0} onRestart={() => run++} />
{/key}
