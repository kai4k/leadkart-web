<script lang="ts">
	/**
	 * OrdersMonthCard: this month's orders and where they are now, as the spec's StageStones: a stone per stage in
	 * journey order with its count in it and its name under it (Go's order states, grouped by what happens to the
	 * order next). The line under it says how many are still open and how many wait for an invoice.
	 */
	import { _ } from 'svelte-i18n';
	import * as Stepper from '#lib/components/ui/stepper/index.ts';
	import { formatPeriodLong } from '#lib/utils/format.ts';
	import { stoneCounts } from '../view-models.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import Widget from './Widget.svelte';

	let { slot, data }: WidgetProps<'orders_month'> = $props();

	const stones = $derived(stoneCounts(data.by_state));
</script>

<Widget
	{slot}
	title={$_('home.orders.title')}
	meta={$_('home.orders.meta', {
		values: { month: formatPeriodLong(data.period), total: data.total }
	})}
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
