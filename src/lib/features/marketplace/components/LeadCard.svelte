<script lang="ts">
	/**
	 * One lead of the storefront as a list row: the masked name, where it is, its tier, what it costs the caller (free
	 * during the pilot, the list price beside it) and how many slots are left. No phone, no full name: the card is what
	 * Go lets a buyer see before buying.
	 */
	import { ListRow } from '#lib/components/data/index.ts';
	import { Badge } from '#lib/components/ui/index.ts';
	import { cardSub, type LeadCard } from '../view-models';

	let {
		card,
		href,
		onclick,
		current = false
	}: {
		card: LeadCard;
		href: string;
		onclick?: (event: MouseEvent) => void;
		current?: boolean;
	} = $props();
</script>

<ListRow {href} {onclick} {current}>
	{#snippet title()}{card.title}{/snippet}
	{#snippet sub()}
		{cardSub(card)}
		<!-- what the buyer can filter by is never cut off -->
		<span class="block whitespace-normal" data-testid="lead-facts">{card.chips.join(' · ')}</span>
	{/snippet}
	{#snippet meta()}{[card.slots.text, card.quality, card.verifiedAgo].join(' · ')}{/snippet}
	{#snippet amount()}
		<span class="font-medium" data-testid="lead-quote">
			{card.quote.text}
		</span>
		{#if card.quote.listText}
			<span class="text-muted-foreground line-through">{card.quote.listText}</span>
		{/if}
	{/snippet}
	{#snippet trailing()}<Badge variant={card.tier.tone}>{card.tier.label}</Badge>{/snippet}
</ListRow>
