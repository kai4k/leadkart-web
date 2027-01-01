<script lang="ts">
	/**
	 * One lead of the cart or of a checkout's result: its masked name and place, what it costs the caller, and a note or
	 * an action at the end. Read from the lead (the cart keeps ids only); a lead that is gone says so,
	 * and one that could not be read offers a retry.
	 */
	import type { Snippet } from 'svelte';
	import { NotFoundError } from '#lib/api/api-errors.ts';
	import { Button } from '#lib/components/ui/index.ts';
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
	const gone = $derived(lead.error instanceof NotFoundError);
</script>

<li class="flex items-start justify-between gap-3 py-2" data-testid="cart-line">
	<div class="min-w-0">
		<p class="truncate font-medium">
			{#if card}{card.title}{:else if gone}A lead no longer on sale{:else if lead.isError}Couldn't
				load this lead{:else}Loading…{/if}
		</p>
		{#if card}
			<p class="text-muted-foreground text-meta">
				{card.place} · {card.quote.text}
			</p>
		{/if}
		{#if !card && lead.isError && !gone}
			<Button variant="ghost" size="sm" onclick={() => lead.refetch()}>Try again</Button>
		{/if}
		{#if lead.data?.owned}
			<p class="text-meta" data-testid="cart-line-owned">Already yours</p>
		{/if}
		{#if note}<p class="text-meta" data-testid="cart-line-note">{note}</p>{/if}
	</div>
	{#if action}{@render action()}{/if}
</li>
