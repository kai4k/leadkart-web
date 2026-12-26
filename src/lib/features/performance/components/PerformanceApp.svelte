<script lang="ts">
	/**
	 * Performance (Reports app): the scorecards of the caller's scope as a tree (each row its team's figures) and the
	 * open member's own scorecard beside it. The period is in the address; the member and the team are page state.
	 */
	import { _ } from 'svelte-i18n';
	import { page } from '$app/state';
	import BarColumns from '#lib/components/data/charts/BarColumns.svelte';
	import { ListRow, PaneHeader } from '#lib/components/data/index.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import DateRangePicker from '#lib/components/form/DateRangePicker.svelte';
	import Select from '#lib/components/form/Select.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { createUrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { formatBps, formatCount, formatDate, formatMoneyShort } from '#lib/utils/format.ts';
	import { COMPARES, periodParams, PRESETS, scorecardRows, today } from '../analytics-views';
	import { scorecardsQuery } from '../queries';
	import MemberDetail from './MemberDetail.svelte';

	const urlFilters = createUrlFilters<{ from?: string; to?: string; compare?: string }>({
		from: { type: 'string', label: 'From' },
		to: { type: 'string', label: 'To' },
		compare: { type: 'string', label: 'Compare' }
	});
	const period = $derived(periodParams(page.url.searchParams, today()));
	let root = $state<string | null>(null);
	let showLeft = $state(false);
	const cards = scorecardsQuery(() => (root ? { ...period, root } : period));
	const rows = $derived(cards.data ? scorecardRows(cards.data, showLeft) : []);
	const rootName = $derived(cards.data?.nodes.find((n) => n.membership_id === root)?.name);

	const selection = createPaneSelection('performance');
	const open = $derived(cards.data?.nodes.find((n) => n.membership_id === selection.id));
	const hasTeam = $derived(cards.data?.nodes.some((n) => n.reports_to === selection.id) ?? false);
</script>

<svelte:head><title>{$_('performance.pageTitle')}</title></svelte:head>
<PageHeader title={$_('nav.items.reportsPerformance')}>
	{#snippet meta()}
		<span class="body-sm text-muted-foreground">
			{$_('performance.range', {
				values: { from: formatDate(period.from), to: formatDate(period.to) }
			})}
		</span>
	{/snippet}
</PageHeader>

{#snippet treeList()}
	<section
		aria-label={$_('performance.listHeading')}
		class="flex h-full min-h-0 flex-col"
		data-testid="performance-list"
	>
		<PaneHeader app="reports" title={$_('performance.listHeading')} />
		<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto">
			<div class="border-border stack stack-tight border-b p-3">
				<DateRangePicker
					label={$_('performance.period')}
					presets={PRESETS}
					valueString={{ start: period.from ?? '', end: period.to ?? '' }}
					onValueStringChange={(v) => urlFilters.setMany({ from: v.start, to: v.end })}
				/>
				<Select
					label={$_('performance.compare')}
					value={period.compare ?? ''}
					options={[
						{ value: '', label: $_('performance.compareNone') },
						{ value: COMPARES[0], label: $_('performance.comparePrevious') },
						{ value: COMPARES[1], label: $_('performance.compareYear') }
					]}
					onchange={(e) => urlFilters.setFilter('compare', e.currentTarget.value)}
				/>
				<div class="flex items-center gap-2">
					<Checkbox id="performance-left" bind:checked={showLeft} />
					<Label for="performance-left">{$_('performance.showLeft')}</Label>
				</div>
				{#if cards.data}
					<p class="text-muted-foreground text-meta">
						{$_('performance.bars', { values: { basis: cards.data.basis } })}
					</p>
				{/if}
				{#if cards.data && !cards.data.target_months}
					<p class="text-muted-foreground text-meta">{$_('performance.detail.noPeriodTarget')}</p>
				{/if}
				{#if root}
					{#if rootName}
						<p class="text-meta">
							{$_('performance.onlyTeamOf', { values: { name: rootName } })}
						</p>
					{/if}
					<Button size="sm" variant="secondary" onclick={() => (root = null)}>
						{$_('performance.detail.wholeTeam')}
					</Button>
				{/if}
			</div>
			<QueryState
				query={cards}
				noun="rows"
				notFound={$_('performance.notFound')}
				isEmpty={(d) => d.nodes.length === 0}
			>
				{#snippet empty()}
					<EmptyState
						icon={TrendingUp}
						title={$_('performance.empty.title')}
						description={$_('performance.empty.description')}
					/>
				{/snippet}
				<ul class="m-0 list-none p-0">
					{#each rows as { node, manager, sales, calls, achievedBps } (node.membership_id)}
						<li>
							<div class="tree-level" style:--depth={node.depth}>
								<ListRow
									onclick={() => selection.open(node.membership_id)}
									current={node.membership_id === selection.id}
									wrap="all"
								>
									{#snippet title()}{node.left
											? $_('performance.left', { values: { name: node.name } })
											: node.name}{/snippet}
									{#snippet sub()}{$_('performance.row', {
											values: { sales: formatMoneyShort(sales), calls: formatCount(calls) }
										})}{#if cards.data?.target_months}
											· {achievedBps === undefined
												? $_('performance.noTarget')
												: $_('performance.ofTarget', {
														values: { percent: formatBps(achievedBps) }
													})}{/if}<span class="sr-only">
											. {manager
												? $_('performance.levelUnder', {
														values: { level: node.depth + 1, manager }
													})
												: $_('performance.level', { values: { level: node.depth + 1 } })}
										</span>{/snippet}
									{#snippet trailing()}
										<BarColumns
											compact
											class="w-16"
											items={node.team_performance.trend.map((value, i) => ({
												key: String(i),
												value
											}))}
										/>
									{/snippet}
								</ListRow>
							</div>
						</li>
					{/each}
				</ul>
			</QueryState>
		</div>
	</section>
{/snippet}

{#snippet detailPane()}
	{#if selection.id}
		{#key selection.id}
			<MemberDetail
				id={selection.id}
				node={open}
				{hasTeam}
				query={period}
				rooted={root !== null}
				onRoot={(id) => (root = id)}
			/>
		{/key}
	{:else}
		<EmptyState
			icon={TrendingUp}
			title={$_('performance.pick.title')}
			description={$_('performance.pick.description')}
		/>
	{/if}
{/snippet}

<div data-app-fit>
	<AppFrame
		list={treeList}
		detail={detailPane}
		bind:detailOpen={selection.detailOpen}
		detailTitle={$_('performance.detail.title')}
	/>
</div>

<style>
	.tree-level {
		--depth: 0;

		padding-inline-start: calc(var(--spacing-4) * var(--depth));
	}
</style>
