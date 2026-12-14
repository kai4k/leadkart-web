<script lang="ts">
	/**
	 * The body of Home's "Complete your data" card (the owner board; the Home draws the card around it and loads this
	 * lazily): the few gaps that stop work first, or, when nothing is missing, the empty widget (an em dash).
	 */
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { dataCompletenessQuery } from '../queries.ts';
	import { cardLines, isComplete } from '../view-models.ts';
	import CompletenessLines from './CompletenessLines.svelte';

	/** The card stays short beside its lane: the rest is on the page. */
	const CARD_LINES = 3;

	const query = dataCompletenessQuery();
</script>

<QueryState {query} noun="data completeness">
	{#snippet children(dto)}
		{#if isComplete(dto)}
			<div class="py-(--space-fit-sm) text-center">
				<p class="display-2 text-muted-foreground" aria-hidden="true">—</p>
				<p class="text-meta text-muted-foreground">Every record is complete.</p>
			</div>
		{:else}
			<CompletenessLines lines={cardLines(dto, CARD_LINES)} label="What your data is missing" />
		{/if}
	{/snippet}
</QueryState>
