<script lang="ts">
	/**
	 * MetersCard: the one component of every bar card on Home (ageing, best sellers, team, packing). The card is
	 * built by `meter-widgets.ts` from the slot's key. A headline number, when the card has one, sits above the bars.
	 */
	import { _ } from 'svelte-i18n';
	import { Badge } from '#lib/components/ui/index.ts';
	import { useAppLinks } from '../app-links.ts';
	import { useDrill } from '../home-drill-links.ts';
	import { meterWidgetOf } from '../meter-widgets.ts';
	import type { HomePeriod } from '../home-date-period.ts';
	import { shownFooter, viewAll } from '../row-widgets.ts';
	import { translator } from '../row-views.ts';
	import type { WidgetSlot } from '../home-layout.ts';
	import MeterList from './MeterList.svelte';
	import ViewAllFooter from './ViewAllFooter.svelte';
	import Widget from './HomeWidgetCard.svelte';

	let { slot, data, period }: { slot: WidgetSlot; data: unknown; period?: HomePeriod } = $props();

	const t = $derived(translator($_));
	const card = $derived(meterWidgetOf(slot.key, data, t, period));
	const links = useAppLinks();
	const drillOf = useDrill();
	const footer = $derived(
		shownFooter(
			card
				? {
						note: card.note,
						action: card.drill && viewAll(t, card.drill, card.title)
					}
				: undefined,
			links(),
			drillOf
		)
	);
</script>

{#snippet footerOf()}
	{#if footer}<ViewAllFooter {footer} />{/if}
{/snippet}

{#if card}
	<Widget {slot} title={card.title} meta={card.meta} footer={footer ? footerOf : undefined}>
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
