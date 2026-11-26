<script lang="ts">
	/**
	 * SalesTargetCard: this month's sales against the goal. The number and the comparison are words first (value,
	 * "of goal", "12% ahead of last month", "needs ₹93K a day"); the chart is the same numbers drawn: the sold line and
	 * its area, the goal as a dashed line, the pace as a dotted one, today as a ring. The axes carry values.
	 */
	import { _ } from 'svelte-i18n';
	import { Badge } from '#lib/components/ui/index.ts';
	import { formatMoneyShort } from '#lib/utils/format.ts';
	import { aheadPercent, CHART, neededPerDay, salesChart } from '../charts.ts';
	import { monthName } from '../meter-widgets.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import Widget from './Widget.svelte';

	let { slot, data }: WidgetProps<'sales_target'> = $props();

	const chart = $derived(salesChart(data));
	const ahead = $derived(aheadPercent(data));
	const need = $derived(neededPerDay(data));
	const done = $derived(
		data.goal_paise > 0 ? Math.round((data.sold_paise / data.goal_paise) * 100) : 0
	);
</script>

<Widget
	{slot}
	title={$_('home.sales.title')}
	meta={$_('home.sales.meta', {
		values: { month: monthName(data.period), day: data.day, days: data.days }
	})}
>
	<p class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
		<span class="text-foreground text-2xl font-semibold tabular-nums"
			>{formatMoneyShort(data.sold_paise)}</span
		>
		<span class="text-muted-foreground text-meta"
			>{$_('home.sales.of', { values: { goal: formatMoneyShort(data.goal_paise) } })}</span
		>
		<Badge variant={ahead >= 0 ? 'success' : 'warning'} class="ms-auto">
			{$_(ahead >= 0 ? 'home.sales.ahead' : 'home.sales.behind', {
				values: { pct: Math.abs(ahead) }
			})}
		</Badge>
	</p>
	<svg
		viewBox="0 0 {CHART.width} {CHART.height}"
		role="img"
		aria-label={$_('home.sales.chart', {
			values: { sold: formatMoneyShort(data.sold_paise), goal: formatMoneyShort(data.goal_paise) }
		})}
		class="block h-auto w-full overflow-visible"
	>
		{#each chart.yTicks as tick (tick.paise)}
			<text x={CHART.left - 6} y={tick.y + 4} text-anchor="end" class="axis">
				{tick.paise === 0 ? '0' : formatMoneyShort(tick.paise)}
			</text>
		{/each}
		{#each chart.xTicks as tick (tick.day)}
			<text x={tick.x} y={CHART.height - 6} text-anchor="middle" class="axis">{tick.day}</text>
		{/each}
		<line
			x1={CHART.left}
			y1={chart.goalY}
			x2={CHART.width - CHART.right}
			y2={chart.goalY}
			class="goal"
		/>
		<line {...chart.pace} class="pace" />
		<path d={chart.area} class="area" />
		<path d={chart.line} class="line" />
		<circle cx={chart.today.x} cy={chart.today.y} r="5" class="today" />
	</svg>
	<p class="text-muted-foreground text-meta">
		{$_('home.sales.caption', { values: { pct: done } })}
		{#if need !== null}
			{' · '}{$_('home.sales.needs', {
				values: { amount: formatMoneyShort(need), left: data.days - data.day }
			})}
		{/if}
	</p>
</Widget>

<style>
	.axis {
		fill: var(--muted-foreground);
		font-size: var(--text-meta);
	}
	.goal {
		stroke: var(--muted-foreground);
		stroke-width: 1.5;
		stroke-dasharray: 5 4;
	}
	.pace {
		stroke: var(--primary-indicator);
		stroke-width: 2;
		stroke-dasharray: 1 5;
		stroke-linecap: round;
	}
	.area {
		fill: var(--primary-soft);
	}
	.line {
		fill: none;
		stroke: var(--primary-indicator);
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.today {
		fill: var(--card);
		stroke: var(--primary-indicator);
		stroke-width: 3;
	}
</style>
