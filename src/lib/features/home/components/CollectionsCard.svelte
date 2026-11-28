<script lang="ts">
	/**
	 * CollectionsCard: what came in today and this week, and the last seven days as bars. Each day is a list item
	 * with its weekday under the bar and its amount over it (a zero day says nothing), so the chart is readable as
	 * words; the bar heights are relative to the best day.
	 */
	import { _ } from 'svelte-i18n';
	import { formatMoneyShort, formatWeekdayShort, parseApiDate } from '#lib/utils/format.ts';
	import { barHeights } from '../charts.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import Widget from './Widget.svelte';

	let { slot, data }: WidgetProps<'collections'> = $props();

	const heights = $derived(barHeights(data.days.map((d) => d.paise)));
	const weekday = (date: string): string => {
		const d = parseApiDate(date);
		return d ? formatWeekdayShort(d) : '';
	};
</script>

<Widget {slot} title={$_('home.collections.title')} meta={$_('home.collections.meta')}>
	<p class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
		<span class="text-foreground text-2xl font-semibold tabular-nums"
			>{formatMoneyShort(data.today_paise)}</span
		>
		<span class="text-muted-foreground text-meta">{$_('home.collections.today')}</span>
		<span class="text-muted-foreground text-meta"
			>· {$_('home.collections.week', {
				values: { amount: formatMoneyShort(data.week_paise) }
			})}</span
		>
	</p>
	<!-- stacked (a narrow grid) the chart is 8rem tall; on the filling grid it takes the room its card has left -->
	<ul
		class="m-0 grid h-32 list-none grid-flow-col auto-cols-fr items-end gap-2 p-0 @min-[1100px]/widgets:h-auto @min-[1100px]/widgets:min-h-16 @min-[1100px]/widgets:flex-1"
	>
		{#each data.days as day, i (day.date)}
			<li class="flex h-full min-w-0 flex-col items-center justify-end gap-1">
				<span class="text-muted-foreground text-meta tabular-nums"
					>{day.paise > 0 ? formatMoneyShort(day.paise) : ''}</span
				>
				<span
					class="bg-primary-indicator w-full max-w-8 rounded-t-control"
					style:height="{Math.max(heights[i] ?? 0, day.paise > 0 ? 0.06 : 0) * 100}%"
					aria-hidden="true"
				></span>
				<span class="text-muted-foreground text-meta border-border w-full border-t pt-1 text-center"
					>{weekday(day.date)}</span
				>
			</li>
		{/each}
	</ul>
</Widget>
