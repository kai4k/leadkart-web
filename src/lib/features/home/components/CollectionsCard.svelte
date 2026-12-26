<script lang="ts">
	/**
	 * CollectionsCard: what came in today and this week, and the last seven days as bars. Each day is a list item
	 * with its weekday under the bar and its amount over it (a zero day says nothing), so the chart is readable as
	 * words; the bar heights are relative to the best day.
	 */
	import { _ } from 'svelte-i18n';
	import { formatMoneyShort, formatWeekdayShort, parseApiDate } from '#lib/utils/format.ts';
	import { useAppLinks } from '../app-links.ts';
	import { barHeights } from '../charts.ts';
	import { useDrill } from '../drill.ts';
	import type { HomePeriod } from '../period.ts';
	import { shownFooter, viewAll } from '../row-widgets.ts';
	import { translator } from '../row-views.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import ViewAllFooter from './ViewAllFooter.svelte';
	import Widget from './Widget.svelte';

	let {
		slot,
		data,
		period = 'this_month'
	}: WidgetProps<'collections'> & { period?: HomePeriod } = $props();

	// only the current month has a "today" and a last seven days; another period is one total
	const current = $derived(period === 'this_month');
	const links = useAppLinks();
	const drillOf = useDrill();
	const footer = $derived(
		shownFooter(
			{ action: data.drill && viewAll(translator($_), data.drill, $_('home.collections.title')) },
			links(),
			drillOf
		)
	);

	const heights = $derived(barHeights(data.days.map((d) => d.paise)));
	const weekday = (date: string): string => {
		const d = parseApiDate(date);
		return d ? formatWeekdayShort(d) : '';
	};
</script>

{#snippet footerOf()}
	{#if footer}<ViewAllFooter {footer} />{/if}
{/snippet}

<Widget
	{slot}
	title={$_('home.collections.title')}
	meta={current ? $_('home.collections.meta') : $_(`home.period.${period}`)}
	footer={footer ? footerOf : undefined}
>
	<p class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
		<span class="text-foreground text-2xl font-semibold tabular-nums">
			{formatMoneyShort(current ? data.today_paise : data.week_paise)}
		</span>
		<span class="text-muted-foreground text-meta">
			{current ? $_('home.collections.today') : $_('home.collections.inPeriod')}
		</span>
		{#if current}
			<span class="text-muted-foreground text-meta">
				· {$_('home.collections.week', {
					values: { amount: formatMoneyShort(data.week_paise) }
				})}
			</span>
		{/if}
	</p>
	{#if current}
		<ul class="m-0 grid h-32 list-none auto-cols-fr grid-flow-col items-end gap-2 p-0">
			{#each data.days as day, i (day.date)}
				<li class="flex h-full min-w-0 flex-col items-center justify-end gap-1">
					<span class="text-muted-foreground text-meta tabular-nums">
						{day.paise > 0 ? formatMoneyShort(day.paise) : ''}
					</span>
					<span
						class="bg-primary-indicator rounded-t-control w-full max-w-8"
						style:height="{Math.max(heights[i] ?? 0, day.paise > 0 ? 0.06 : 0) * 100}%"
						aria-hidden="true"
					></span>
					<span
						class="text-muted-foreground text-meta border-border w-full border-t pt-1 text-center"
					>
						{weekday(day.date)}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</Widget>
