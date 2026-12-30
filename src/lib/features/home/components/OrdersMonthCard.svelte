<script lang="ts">
	/**
	 * OrdersMonthCard: this month's orders and where they are now, as the spec's StageStones: a stone per stage in
	 * journey order with its count in it and its name under it (Go's order states, grouped by what happens to the
	 * order next). The line under it says how many are still open and how many wait for an invoice.
	 */
	import { _ } from 'svelte-i18n';
	import * as Stepper from '#lib/components/ui/stepper/index.ts';
	import { useAppLinks } from '../app-links.ts';
	import { useDrill } from '../home-drill-links.ts';
	import { periodName, type HomePeriod } from '../home-date-period.ts';
	import { shownFooter, viewAll } from '../row-widgets.ts';
	import { translator } from '../row-views.ts';
	import { stoneCounts } from '../view-models.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import ViewAllFooter from './ViewAllFooter.svelte';
	import Widget from './HomeWidgetCard.svelte';

	let {
		slot,
		data,
		period = 'this_month'
	}: WidgetProps<'orders_month'> & { period?: HomePeriod } = $props();

	const title = $derived(
		period === 'this_month' ? $_('home.orders.title') : $_('home.orders.titleOther')
	);
	const links = useAppLinks();
	const drillOf = useDrill();
	const footer = $derived(
		shownFooter(
			{ action: data.drill && viewAll(translator($_), data.drill, title) },
			links(),
			drillOf
		)
	);

	const stones = $derived(stoneCounts(data.by_state));
</script>

{#snippet footerOf()}
	{#if footer}<ViewAllFooter {footer} />{/if}
{/snippet}

<Widget
	{slot}
	{title}
	meta={$_('home.orders.meta', {
		values: { month: periodName(data.period, period), total: data.total }
	})}
	footer={footer ? footerOf : undefined}
>
	<Stepper.Root variant="stones" ariaLabel={$_('home.orders.stages')}>
		{#each stones as stone, i (stone.id)}
			<Stepper.Step
				index={stone.count}
				label={$_('home.orders.stage', { values: { stage: stone.id } })}
				state={stone.id === 'sent' ? 'current' : 'pending'}
				last={i === stones.length - 1}
			/>
		{/each}
	</Stepper.Root>
	<p class="text-muted-foreground text-meta">
		{$_('home.orders.open', { values: { open: data.open } })}
		{#if data.waiting_over_24h_for_invoice > 0}
			{' · '}{$_('home.orders.waiting', { values: { count: data.waiting_over_24h_for_invoice } })}
		{/if}
	</p>
</Widget>
