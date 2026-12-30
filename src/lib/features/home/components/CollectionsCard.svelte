<script lang="ts">
	/**
	 * CollectionsCard: what came in today and this week, and the last seven days as bars. Each day is a list item
	 * with its weekday under the bar and its amount over it (a zero day says nothing), so the chart is readable as
	 * words; the bar heights are relative to the best day.
	 */
	import { _ } from 'svelte-i18n';
	import BarColumns from '#lib/components/data/charts/BarColumns.svelte';
	import { formatMoneyShort, formatWeekdayShort, parseApiDate } from '#lib/utils/format.ts';
	import { useAppLinks } from '../app-links.ts';
	import { useDrill } from '../home-drill-links.ts';
	import type { HomePeriod } from '../home-date-period.ts';
	import { shownFooter, viewAll } from '../row-widgets.ts';
	import { translator } from '../row-views.ts';
	import type { WidgetProps } from '../widget-props.ts';
	import ViewAllFooter from './ViewAllFooter.svelte';
	import Widget from './HomeWidgetCard.svelte';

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

	const weekday = (date: string): string => {
		const d = parseApiDate(date);
		return d ? formatWeekdayShort(d) : '';
	};
	const columns = $derived(
		data.days.map((d) => ({
			key: d.date,
			value: d.paise,
			label: weekday(d.date),
			text: d.paise > 0 ? formatMoneyShort(d.paise) : ''
		}))
	);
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
		<BarColumns items={columns} />
	{/if}
</Widget>
