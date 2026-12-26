<script lang="ts">
	/** One member's scorecard: their own figures (against the compared period), their targets and the trend. */
	import { _ } from 'svelte-i18n';
	import BarColumns from '#lib/components/data/charts/BarColumns.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Progress, StatCard } from '#lib/components/ui/index.ts';
	import { NotFoundError } from '#lib/api/errors.ts';
	import { formatCount, formatDate, formatMoney, formatMoneyShort } from '#lib/utils/format.ts';
	import { ACHIEVED, changePercent, salesOf } from '../analytics-views';
	import { memberScorecardQuery } from '../queries';
	import type { ScorecardNode } from '../schemas';
	import { metricValue, METRICS } from '../view-models';

	type Props = {
		id: string;
		/** the member's row in the tree: their team's figures */
		node: ScorecardNode | undefined;
		/** someone in the tree reports to them */
		hasTeam: boolean;
		query: Record<string, string>;
		rooted: boolean;
		onRoot: (id: string | null) => void;
	};
	let { id, node, hasTeam, query, rooted, onRoot }: Props = $props();

	const member = memberScorecardQuery(
		() => id,
		() => query
	);
	const data = $derived(member.data);

	const tiles = $derived.by(() => {
		if (!data) return [];
		const { metrics: now, compare, basis } = data;
		const tile = (
			key: string,
			value: number,
			before: number | undefined,
			format: (n: number) => string = formatCount
		) => ({ key, value: format(value), percent: changePercent(value, before) });
		return [
			tile('sales', salesOf(basis, now), compare && salesOf(basis, compare), formatMoneyShort),
			tile('collected', now.collected_paise, compare?.collected_paise, formatMoneyShort),
			tile('calls', now.calls, compare?.calls),
			tile('connected', now.connected, compare?.connected),
			tile('converted', now.leads_converted, compare?.leads_converted),
			tile('orders', now.orders, compare?.orders),
			tile('newCustomers', now.new_customers, compare?.new_customers),
			tile('onTime', now.followups_on_time, compare?.followups_on_time),
			tile('overdue', data.open_overdue_follow_ups, undefined)
		];
	});
	const trend = $derived(
		(data?.series.points ?? []).map((p) => ({
			key: p.start,
			value: p.net_invoiced_paise,
			label: formatDate(p.start),
			text: p.net_invoiced_paise > 0 ? formatMoneyShort(p.net_invoiced_paise) : ''
		}))
	);
	const calls = $derived(
		(data?.series.points ?? []).map((p) => ({
			key: p.start,
			value: p.calls,
			label: formatDate(p.start),
			text: p.calls > 0 ? formatCount(p.calls) : ''
		}))
	);
	const series = $derived([
		{ key: 'trend', title: $_('performance.detail.trend'), items: trend, format: formatMoneyShort },
		{ key: 'calls', title: $_('performance.detail.calls'), items: calls, format: formatCount }
	]);
	// more columns than fit with words under them
	const LABELLED = 8;
</script>

<DetailPane testId="performance-detail">
	{#snippet title()}{data?.member.name ?? node?.name ?? $_('performance.detail.title')}{/snippet}
	<div class="stack p-4">
		{#if member.error instanceof NotFoundError}
			<p class="text-muted-foreground">{$_('performance.notFound')}</p>
		{:else}
			<QueryState query={member} noun="rows">
				{#if data}
					<div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,11rem),1fr))] gap-3">
						{#each tiles as t (t.key)}
							<StatCard
								label={$_('performance.metric', { values: { metric: t.key } })}
								value={t.value}
								timeframe={`${formatDate(data.from)} – ${formatDate(data.to)}`}
								delta={t.percent === undefined
									? undefined
									: { value: t.percent, period: $_('performance.detail.vsCompare') }}
							/>
						{/each}
					</div>
					{#if node && hasTeam}
						<p class="text-muted-foreground">
							{$_('performance.detail.team', {
								values: {
									sales: formatMoney(salesOf(data.basis, node.team)),
									collected: formatMoney(node.team.collected_paise),
									calls: formatCount(node.team.calls)
								}
							})}
						</p>
					{/if}
					{#if data.sales_target_paise || METRICS.some((m) => data.activity_targets[m])}
						<section class="stack stack-tight" aria-label={$_('performance.detail.targets')}>
							<h3 class="h6">{$_('performance.detail.targets')}</h3>
							{#if data.sales_target_paise}
								<Progress
									variant="meter"
									label={$_('performance.detail.salesTarget')}
									value={salesOf(data.basis, data.metrics)}
									max={data.sales_target_paise}
									valueLabel={$_('performance.detail.ofTarget', {
										values: {
											achieved: formatMoney(salesOf(data.basis, data.metrics)),
											target: formatMoney(data.sales_target_paise)
										}
									})}
								/>
							{/if}
							{#each METRICS as metric (metric)}
								{@const target = data.activity_targets[metric]}
								{#if target}
									{@const achieved = data.metrics[ACHIEVED[metric]] as number}
									<Progress
										variant="meter"
										label={$_('activityTargets.metric', { values: { metric } })}
										value={achieved}
										max={target}
										valueLabel={$_('performance.detail.ofTarget', {
											values: {
												achieved: metricValue(metric, achieved),
												target: metricValue(metric, target)
											}
										})}
									/>
								{/if}
							{/each}
						</section>
					{/if}
					{#each series as s (s.key)}
						{#if s.items.length > 0}
							<section class="stack stack-tight" aria-label={s.title}>
								<h3 class="h6">{s.title}</h3>
								<BarColumns compact={s.items.length > LABELLED} items={s.items} />
								{#if s.items.length > LABELLED}
									<p class="text-muted-foreground text-meta">
										{$_('performance.detail.trendRange', {
											values: {
												from: s.items[0]?.label,
												to: s.items.at(-1)?.label,
												best: s.format(Math.max(...s.items.map((i) => i.value)))
											}
										})}
									</p>
								{/if}
							</section>
						{/if}
					{/each}
					{#if rooted}
						<Button size="sm" variant="secondary" onclick={() => onRoot(null)}>
							{$_('performance.detail.wholeTeam')}
						</Button>
					{:else if node && hasTeam}
						<Button size="sm" variant="secondary" onclick={() => onRoot(id)}>
							{$_('performance.detail.onlyTeam')}
						</Button>
					{/if}
				{/if}
			</QueryState>
		{/if}
	</div>
</DetailPane>
