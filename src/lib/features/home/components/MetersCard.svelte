<script lang="ts">
	/**
	 * MetersCard: the one component of every bar card on Home (ageing, best sellers, team, packing). The card is
	 * built by `meter-widgets.ts` from the slot's key. A headline number, when the card has one, sits above the bars.
	 */
	import { _ } from 'svelte-i18n';
	import { Badge } from '#lib/components/ui/index.ts';
	import { meterWidgetOf } from '../meter-widgets.ts';
	import { translator } from '../row-views.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import MeterList from './MeterList.svelte';
	import Widget from './Widget.svelte';

	let { slot, data }: { slot: WidgetSlot; data: unknown } = $props();

	const card = $derived(meterWidgetOf(slot.key, data, translator($_)));
</script>

{#snippet note()}
	<span class="text-muted-foreground text-meta">{card?.note ?? ''}</span>
{/snippet}

{#if card}
	<Widget {slot} title={card.title} meta={card.meta} footer={card.note ? note : undefined}>
		{#if card.headline}
			<p class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
				<span class="text-foreground text-2xl font-semibold tabular-nums">
					{card.headline.value}
				</span>
				{#if card.headline.label}
					<span class="text-muted-foreground text-meta">{card.headline.label}</span>
				{/if}
				{#if card.headline.chip}
					<Badge variant={card.headline.chip.tone} class="ms-auto">
						{card.headline.chip.label}
					</Badge>
				{/if}
			</p>
		{/if}
		{#if card.isEmpty}
			<p class="text-muted-foreground text-meta py-6 text-center">{card.empty}</p>
		{:else if card.meters.length > 0}
			<MeterList items={card.meters} />
		{/if}
	</Widget>
{/if}
