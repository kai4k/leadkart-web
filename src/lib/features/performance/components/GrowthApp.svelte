<script lang="ts">
	/** Growth (Reports app): a financial year month by month, like for like against the year before when asked. */
	import { _ } from 'svelte-i18n';
	import { page } from '$app/state';
	import BarColumns from '#lib/components/data/charts/BarColumns.svelte';
	import { DataTable, type DataTableColumn } from '#lib/components/data/data-table/index.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import Select from '#lib/components/form/Select.svelte';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { EmptyState, StatCard } from '#lib/components/ui/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import { createUrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { formatBps, formatDate, formatPeriodLong } from '#lib/utils/format.ts';
	import { growthParams, growthValue, today } from '../analytics-views';
	import { growthQuery } from '../queries';
	import type { Growth } from '../schemas';

	const METRICS = [
		'sales_paise',
		'credited_paise',
		'collected_paise',
		'refunded_paise',
		'customers_new',
		'customers_active',
		'customers_lapsed',
		'leads_new',
		'leads_converted',
		'conversion_bps',
		'purchased_leads',
		'purchased_converted',
		'team_size'
	];
	const TILES = [
		'sales_paise',
		'collected_paise',
		'customers_new',
		'customers_active',
		'leads_converted'
	];

	const urlFilters = createUrlFilters<{ fy?: string; compare?: string; metric?: string }>({
		fy: { type: 'string', label: 'Year' },
		compare: { type: 'string', label: 'Compare' },
		metric: { type: 'string', label: 'Metric' }
	});
	const params = $derived(growthParams(page.url.searchParams, today()));
	const metric = $derived(
		METRICS.find((m) => m === page.url.searchParams.get('metric')) ?? 'sales_paise'
	);
	const growth = growthQuery(() => params);
	const years = $derived.by(() => {
		const known = growth.data?.financial_years.toReversed() ?? [];
		return known.includes(params.fy ?? '') ? known : [params.fy ?? '', ...known];
	});
	// sales are booked or billed by the company's setting, which only Go's answer says
	const name = (m: string) =>
		m === 'sales_paise' && growth.data
			? $_('leaderboard.salesBasis', { values: { basis: growth.data.basis } })
			: $_('growth.names', { values: { metric: m } });
	const range = (r: { from: string; to: string }) => `${formatDate(r.from)} – ${formatDate(r.to)}`;
	const compared = (c: Growth['mom_compared']) => ({
		values: {
			current: range(c.current),
			against: range(c.against),
			running: String(c.month_to_date)
		}
	});

	type Total = { measure: string };
	type MonthRow = {
		month: string;
		through: string | undefined;
		value: number | undefined;
		before: number | undefined;
	};
	const months = $derived<MonthRow[]>(
		(growth.data?.rows ?? []).map((row, i) => ({
			month: row.month,
			through: row.through,
			value: row.metrics[metric],
			before: growth.data?.compare_months?.[i]?.metrics[metric]
		}))
	);
	const monthColumns = $derived<DataTableColumn<MonthRow>[]>([
		{
			id: 'month',
			header: $_('growth.month'),
			accessor: (r) =>
				r.through
					? $_('growth.partMonth', {
							values: { month: formatPeriodLong(r.month), date: formatDate(r.through) }
						})
					: formatPeriodLong(r.month),
			primary: true
		},
		{
			id: 'value',
			header: name(metric),
			accessor: (r) => growthValue(metric, r.value),
			align: 'end'
		},
		...(params.compare_fy
			? [
					{
						id: 'before',
						header: $_('growth.thisYear', { values: { year: params.compare_fy } }),
						accessor: (r: MonthRow) => growthValue(metric, r.before),
						align: 'end' as const
					}
				]
			: [])
	]);
	const totalColumns = $derived<DataTableColumn<Total>[]>([
		{
			id: 'measure',
			header: $_('growth.measure'),
			accessor: (r) => name(r.measure),
			primary: true
		},
		{
			id: 'total',
			header: $_('growth.thisYear', { values: { year: params.fy } }),
			accessor: (r) => growthValue(r.measure, growth.data?.totals[r.measure]),
			align: 'end'
		},
		...(params.compare_fy
			? [
					{
						id: 'before',
						header: $_('growth.thisYear', { values: { year: params.compare_fy } }),
						accessor: (r: Total) =>
							growthValue(r.measure, growth.data?.compare_totals?.[r.measure]),
						align: 'end' as const
					}
				]
			: [])
	]);
</script>

<svelte:head><title>{$_('growth.pageTitle')}</title></svelte:head>
<PageHeader title={$_('nav.items.reportsGrowth')} />

<div class="stack">
	<div class="flex flex-wrap items-end gap-3">
		<Select
			label={$_('growth.year')}
			value={params.fy}
			options={years.map((fy) => ({ value: fy, label: fy }))}
			onchange={(e) => urlFilters.setFilter('fy', e.currentTarget.value)}
		/>
		<Select
			label={$_('growth.metric')}
			value={metric}
			options={METRICS.map((m) => ({ value: m, label: name(m) }))}
			onchange={(e) => urlFilters.setFilter('metric', e.currentTarget.value)}
		/>
		<div class="flex items-center gap-2">
			<Checkbox
				id="growth-compare"
				checked={params.compare_fy !== undefined}
				onCheckedChange={(on) => urlFilters.setFilter('compare', on === true ? 'true' : '')}
			/>
			<Label for="growth-compare">{$_('growth.compare')}</Label>
		</div>
	</div>

	<QueryState query={growth} noun="rows" isEmpty={(d) => d.rows.length === 0}>
		{#snippet empty()}
			<EmptyState
				icon={TrendingUp}
				title={$_('growth.empty.title')}
				description={$_('growth.empty.description')}
			/>
		{/snippet}
		{#if growth.data}
			{@const data = growth.data}
			{#if data.period}
				<div class="text-muted-foreground text-meta">
					<p>{$_('growth.counted', { values: { range: range(data.period) } })}</p>
					{#if data.compare_period}
						<p>{$_('growth.countedAgainst', { values: { range: range(data.compare_period) } })}</p>
					{/if}
					<p>{$_('growth.momCompared', compared(data.mom_compared))}</p>
					<p>{$_('growth.yoyCompared', compared(data.yoy_compared))}</p>
				</div>
			{/if}
			<div class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
				{#each TILES as m (m)}
					{@const mom = data.mom_bps[m]}
					{@const yoy = data.yoy_bps[m]}
					<StatCard
						label={name(m)}
						value={growthValue(m, data.totals[m])}
						timeframe={$_('growth.thisYear', { values: { year: params.fy } })}
						delta={mom === null || mom === undefined
							? undefined
							: { value: mom / 100, period: $_('growth.vsMonth') }}
						hint={yoy === null || yoy === undefined
							? undefined
							: $_('growth.yoy', { values: { change: formatBps(yoy) } })}
					/>
				{/each}
			</div>
			<section class="stack stack-tight" aria-label={name(metric)}>
				<h2 class="h5">{name(metric)}</h2>
				<BarColumns compact items={months.map((r) => ({ key: r.month, value: r.value ?? 0 }))} />
			</section>
			<div class="stack stack-tight">
				<h2 class="h5">{$_('growth.months')}</h2>
				<DataTable
					columns={monthColumns}
					data={months}
					getRowId={(r) => r.month}
					noun="rows"
					caption={$_('growth.months')}
				/>
			</div>
			<div class="stack stack-tight">
				<h2 class="h5">{$_('growth.totals')}</h2>
				<DataTable
					columns={totalColumns}
					data={METRICS.map((measure) => ({ measure }))}
					getRowId={(r) => r.measure}
					noun="rows"
					caption={$_('growth.totals')}
				/>
			</div>
		{/if}
	</QueryState>
</div>
