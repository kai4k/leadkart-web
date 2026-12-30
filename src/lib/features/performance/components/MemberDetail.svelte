<script lang="ts">
	/** One member's scorecard: their own figures (against the compared period), their targets and the trend. */
	import { _ } from 'svelte-i18n';
	import BarColumns from '#lib/components/data/charts/BarColumns.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Progress, StatCard } from '#lib/components/ui/index.ts';
	import type { ActivityChanges } from '#lib/api/generated/contract/analytics.ts';
	import { NotFoundError } from '#lib/api/api-errors.ts';
	import { formatCount, formatDate, formatMoney, formatMoneyShort } from '#lib/utils/format.ts';
	import { memberScorecardQuery } from '../queries';
	import type { MemberScorecard, ScorecardNode } from '../schemas';
	import { metricValue, METRICS, TARGET_METRICS } from '../view-models';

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
		const { metrics: now, change_bps } = data;
		const tile = (
			key: string,
			value: number,
			metric?: keyof typeof ActivityChanges.shape,
			format: (n: number) => string = formatCount,
			timeframe = `${formatDate(data.from)} – ${formatDate(data.to)}`
		) => {
			const bps = metric === undefined ? undefined : change_bps?.[metric];
			return {
				label:
					key === 'sales'
						? $_('leaderboard.salesBasis', { values: { basis: data.basis } })
						: $_('performance.metric', { values: { metric: key } }),
				key,
				value: format(value),
				timeframe,
				percent: bps === null || bps === undefined ? undefined : bps / 100
			};
		};
		return [
			tile('sales', data.own_performance.sales_paise, 'sales_paise', formatMoneyShort),
			tile('collected', now.collected_paise, 'collected_paise', formatMoneyShort),
			tile('calls', now.calls, 'calls'),
			tile('connected', now.connected, 'connected'),
			tile('converted', now.leads_converted, 'leads_converted'),
			tile('orders', now.orders, 'orders'),
			tile('newCustomers', now.new_customers, 'new_customers'),
			tile('onTime', now.followups_on_time, 'followups_on_time'),
			tile(
				'overdue',
				data.open_overdue_follow_ups,
				undefined,
				formatCount,
				$_('performance.detail.asOfToday')
			)
		];
	});
	const trend = $derived(
		(data?.series.points ?? []).map((p) => ({
			key: p.start,
			value: p.sales_paise,
			label: formatDate(p.start),
			text: p.sales_paise > 0 ? formatMoneyShort(p.sales_paise) : ''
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
		{
			key: 'trend',
			title: $_('performance.detail.trend', { values: { basis: data?.basis ?? '' } }),
			items: trend,
			format: formatMoneyShort
		},
		{ key: 'calls', title: $_('performance.detail.calls'), items: calls, format: formatCount }
	]);
	// more columns than fit with words under them
	const LABELLED = 8;
</script>

{#snippet targets(performance: MemberScorecard['own_performance'], title: string)}
	<section class="stack stack-tight" aria-label={title}>
		<h3 class="h6">{title}</h3>
		{#if performance.sales_target_paise === undefined && Object.keys(performance.activity_targets).length === 0}
			<p class="text-muted-foreground">{$_('performance.noTarget')}</p>
		{:else}
			{#if performance.sales_target_paise !== undefined}
				<Progress
					variant="meter"
					label={$_('performance.detail.salesTarget')}
					value={performance.sales_paise}
					max={performance.sales_target_paise}
					valueLabel={$_('performance.detail.ofTarget', {
						values: {
							achieved: formatMoney(performance.sales_paise),
							target: formatMoney(performance.sales_target_paise)
						}
					})}
				/>
			{/if}
			{#each METRICS as metric (metric)}
				{@const target = performance.activity_targets[metric]}
				{@const achieved = performance.achieved[metric]}
				{#if target !== undefined && achieved !== undefined}
					<Progress
						variant="meter"
						label={$_(TARGET_METRICS[metric].label)}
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
		{/if}
	</section>
{/snippet}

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
								label={t.label}
								value={t.value}
								timeframe={t.timeframe}
								delta={t.percent === undefined || !data.compare_period
									? undefined
									: {
											value: t.percent,
											period: $_('performance.detail.vsCompare', {
												values: {
													from: formatDate(data.compare_period.from),
													to: formatDate(data.compare_period.to)
												}
											})
										}}
							/>
						{/each}
					</div>
					{#if node && hasTeam}
						<p class="text-muted-foreground">
							{$_('performance.detail.team', {
								values: {
									sales: formatMoney(data.team_performance.sales_paise),
									collected: formatMoney(node.team.collected_paise),
									calls: formatCount(node.team.calls)
								}
							})}
						</p>
					{/if}
					{#if data.target_months}
						{@render targets(data.own_performance, $_('performance.detail.targets'))}
						{#if hasTeam}
							{@render targets(data.team_performance, $_('performance.detail.teamTargets'))}
						{/if}
					{:else}
						<p class="text-muted-foreground">{$_('performance.detail.noPeriodTarget')}</p>
					{/if}
					{#each series as s (s.key)}
						{#if s.items.length > 0}
							<section class="stack stack-tight" aria-label={s.title}>
								<h3 class="h6">{s.title}</h3>
								<BarColumns compact={s.items.length > LABELLED} items={s.items} />
								{#if s.items.length > LABELLED}
									<ul class="sr-only">
										{#each s.items as item (item.key)}
											<li>
												{$_('performance.detail.point', {
													values: { label: item.label, value: s.format(item.value) }
												})}
											</li>
										{/each}
									</ul>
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
					{#if !rooted && node && hasTeam}
						<Button size="sm" variant="secondary" onclick={() => onRoot(id)}>
							{$_('performance.detail.onlyTeam')}
						</Button>
					{/if}
				{/if}
			</QueryState>
		{/if}
		{#if rooted}
			<Button size="sm" variant="secondary" onclick={() => onRoot(null)}>
				{$_('performance.detail.wholeTeam')}
			</Button>
		{/if}
	</div>
</DetailPane>
