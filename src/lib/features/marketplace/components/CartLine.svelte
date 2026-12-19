<script lang="ts">
	/**
	 * One lead of the cart or of a checkout's result: its masked name and place, what it costs the caller, and a note or
	 * an action at the end. Read from the lead (the cart keeps ids only); a lead that is gone says so.
	 */
	import type { Snippet } from 'svelte';
	import { leadDetailQuery } from '../queries';
	import { toLeadCard } from '../view-models';

	let {
		leadId,
		note,
		action
	}: {
		leadId: string;
		/** a result line's sentence, under the name */
		note?: string;
		/** the line's own action (Remove) */
		action?: Snippet;
	} = $props();

	const lead = leadDetailQuery(() => leadId);
	const card = $derived(lead.data ? toLeadCard(lead.data) : null);
</script>

<li class="flex items-start justify-between gap-3 py-2" data-testid="cart-line">
	<div class="min-w-0">
		<p class="truncate font-medium">
			{card ? card.title : lead.isError ? 'A lead no longer on sale' : 'Loading…'}
		</p>
		{#if card}
			<p class="text-muted-foreground text-meta">
				{card.place} · {card.quote.text}
			</p>
		{/if}
		{#if lead.data?.owned}
			<p class="text-meta" data-testid="cart-line-owned">Already yours</p>
		{/if}
		{#if note}<p class="text-meta" data-testid="cart-line-note">{note}</p>{/if}
	</div>
	{#if action}{@render action()}{/if}
</li>
