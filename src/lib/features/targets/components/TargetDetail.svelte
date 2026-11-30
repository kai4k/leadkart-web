<script lang="ts">
	/**
	 * One member's target in the detail pane: the four numbers (target, achieved, to go, what each remaining day has to
	 * bring in), the product lines with the boxes sold, and, for one month, the versions of the plan. The numbers are
	 * the member's own; their team's roll-up is the row's (Go adds the tree up, never the browser). The days left are
	 * the company's calendar's (the month under way only).
	 */
	import { _ } from 'svelte-i18n';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { resolve } from '$app/paths';
	import { LinkedRecords } from '#lib/components/data/index.ts';
	import { Badge, StatCard } from '#lib/components/ui/index.ts';
	import { formatDateTime, formatMoney, formatPeriodLong } from '#lib/utils/format.ts';
	import { targetHistoryQuery } from '../queries';
	import type { Period, TargetNode } from '../schemas';
	import { daysInMonth, daysLeft, targetNumbers, type TargetCalendar } from '../view-models';

	let {
		node,
		range,
		calendar
	}: { node: TargetNode; range: { from: Period; to: Period }; calendar: TargetCalendar } = $props();

	const single = $derived(range.from === range.to);
	const timeframe = $derived(
		single ? formatPeriodLong(range.from) : $_('targets.detail.thisQuarter')
	);
	// the days left of the month under way (a quarter or another month has no daily pace)
	const underWay = $derived(single && range.from === calendar.thisMonth);
	const left = $derived(underWay ? daysLeft(calendar) : 0);
	const numbers = $derived(targetNumbers(node, left));
	const money = (paise: number | null) => (paise === null ? '—' : formatMoney(paise));

	// where the numbers come from: the orders placed in the range, in the Orders app (the caller's own orders scope;
	// the URL carries no member)
	const related = $derived([
		{
			href: `${resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders' })}?${new URLSearchParams(
				{
					placed_from: `${range.from}-01`,
					placed_to: `${range.to}-${String(daysInMonth(range.to)).padStart(2, '0')}`
				}
			)}`,
			label: $_('targets.detail.orders', {
				values: {
					from: formatPeriodLong(range.from),
					to: formatPeriodLong(range.to),
					span: single ? 'month' : 'range'
				}
			}),
			app: 'orders' as const
		}
	]);

	const history = targetHistoryQuery(() =>
		single && node.version > 0 ? { membershipId: node.membership_id, period: range.from } : null
	);
</script>

<DetailPane testId="target-detail">
	{#snippet title()}{node.name}{/snippet}
	{#snippet meta()}{timeframe}{/snippet}
	{#snippet badge()}{#if !node.active}<Badge size="sm" variant="neutral"
				>{$_('targets.detail.left')}</Badge
			>{/if}{/snippet}

	<div class="stack p-4">
		<div class="grid gap-3 @md:grid-cols-2">
			<StatCard
				label={$_('targets.detail.target')}
				value={money(numbers.targetPaise)}
				{timeframe}
			/>
			<StatCard
				label={$_('targets.detail.achieved')}
				value={money(numbers.achievedPaise)}
				{timeframe}
			/>
			<StatCard label={$_('targets.detail.toGo')} value={money(numbers.toGoPaise)} {timeframe} />
			<StatCard
				label={$_('targets.detail.perDay')}
				value={money(numbers.perDayPaise)}
				{timeframe}
				hint={underWay ? $_('targets.detail.daysLeft', { values: { days: left } }) : undefined}
			/>
		</div>

		<LinkedRecords label={$_('targets.detail.related')} items={related} />

		{#if node.products.length > 0}
			<section aria-label={$_('targets.detail.products')} class="stack stack-tight">
				<h3 class="h6">{$_('targets.detail.products')}</h3>
				<ul class="m-0 list-none p-0" data-testid="target-products">
					{#each node.products as product (product.product_id)}
						<li class="border-border flex items-baseline justify-between gap-3 border-b py-2">
							<span class="min-w-0 truncate">{product.name ?? product.product_id}</span>
							<span class="text-muted-foreground tabular-nums">
								{$_('targets.detail.boxes', {
									values: { sold: product.sold_qty, target: product.target_qty }
								})}
							</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if history.data && history.data.versions.length > 0}
			<section aria-label={$_('targets.detail.versions')} class="stack stack-tight">
				<h3 class="h6">{$_('targets.detail.versions')}</h3>
				<ol class="m-0 list-none p-0" data-testid="target-versions">
					{#each history.data.versions as version (version.version)}
						<li class="border-border flex items-baseline justify-between gap-3 border-b py-2">
							<span class="min-w-0 truncate">
								{$_('targets.detail.version', {
									values: { version: version.version, value: money(version.value_paise) }
								})}{#if version.reason}
									· {version.reason}{/if}
							</span>
							<span class="text-muted-foreground text-meta shrink-0">
								{version.changed_by_name ?? $_('targets.detail.support')} · {formatDateTime(
									version.changed_at
								)}
							</span>
						</li>
					{/each}
				</ol>
			</section>
		{/if}
	</div>
</DetailPane>
