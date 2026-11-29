<script lang="ts">
	/**
	 * One member's target in the detail pane: the four numbers (target, achieved, to go, what each remaining day has to
	 * bring in), the product lines with the boxes sold, and, for one month, the versions of the plan. The numbers are
	 * the member's own; their team's roll-up is the row's (Go adds the tree up, never the browser).
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { resolve } from '$app/paths';
	import { LinkedRecords } from '#lib/components/data/index.ts';
	import { Badge, StatCard } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDateTime, formatMoney, formatMonthLong } from '#lib/utils/format.ts';
	import { targetHistoryQuery } from '../queries';
	import type { Period, TargetNode } from '../schemas';
	import { daysInMonth, targetNumbers } from '../view-models';

	let { node, range, now }: { node: TargetNode; range: { from: Period; to: Period }; now: Date } =
		$props();

	const single = $derived(range.from === range.to);
	const monthDate = $derived(
		new Date(Number(range.from.slice(0, 4)), Number(range.from.slice(5)) - 1, 1)
	);
	const timeframe = $derived(single ? formatMonthLong(monthDate) : 'This quarter');
	// the days left of the month under way (a quarter or another month has no daily pace)
	const underWay = $derived(
		single && range.from === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
	);
	const daysLeft = $derived(underWay ? daysInMonth(range.from) - now.getDate() : 0);
	const numbers = $derived(targetNumbers(node, daysLeft));
	const money = (paise: number | null) => (paise === null ? '—' : formatMoney(paise));

	// where the numbers come from: the orders (and, for whoever may read them, the invoices behind a billed month)
	const related = $derived([
		{
			href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders' }),
			label: 'Orders',
			app: 'orders' as const
		},
		...(session.can(P.ordersInvoicesRead)
			? [
					{
						href: `${resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', { kind: 'orders' })}?status=invoiced`,
						label: 'Invoiced orders',
						app: 'orders' as const
					}
				]
			: [])
	]);

	const history = targetHistoryQuery(() =>
		single && node.version > 0 ? { membershipId: node.membership_id, period: range.from } : null
	);
</script>

<DetailPane testId="target-detail">
	{#snippet title()}{node.name}{/snippet}
	{#snippet meta()}{timeframe}{/snippet}
	{#snippet badge()}{#if !node.active}<Badge size="sm" variant="neutral">Left the company</Badge
			>{/if}{/snippet}

	<div class="stack p-4">
		<div class="grid gap-3 @md:grid-cols-2">
			<StatCard label="Target" value={money(numbers.targetPaise)} {timeframe} />
			<StatCard label="Achieved" value={money(numbers.achievedPaise)} {timeframe} />
			<StatCard label="To go" value={money(numbers.toGoPaise)} {timeframe} />
			<StatCard
				label="Per day needed"
				value={money(numbers.perDayPaise)}
				{timeframe}
				hint={underWay ? `${daysLeft} days left` : undefined}
			/>
		</div>

		<LinkedRecords label="Related" items={related} />

		{#if node.products.length > 0}
			<section aria-label="Product targets" class="stack stack-tight">
				<h3 class="h6">Products</h3>
				<ul class="m-0 list-none p-0" data-testid="target-products">
					{#each node.products as product (product.product_id)}
						<li class="border-border flex items-baseline justify-between gap-3 border-b py-2">
							<span class="min-w-0 truncate">{product.name ?? product.product_id}</span>
							<span class="text-muted-foreground tabular-nums">
								{product.sold_qty} of {product.target_qty} boxes
							</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if history.data && history.data.versions.length > 0}
			<section aria-label="Versions" class="stack stack-tight">
				<h3 class="h6">Versions</h3>
				<ol class="m-0 list-none p-0" data-testid="target-versions">
					{#each history.data.versions as version (version.version)}
						<li class="border-border flex items-baseline justify-between gap-3 border-b py-2">
							<span class="min-w-0 truncate">
								v{version.version}: {money(version.value_paise)}{#if version.reason}
									· {version.reason}{/if}
							</span>
							<span class="text-muted-foreground text-meta shrink-0">
								{version.changed_by_name ?? 'Support'} · {formatDateTime(version.changed_at)}
							</span>
						</li>
					{/each}
				</ol>
			</section>
		{/if}
	</div>
</DetailPane>
