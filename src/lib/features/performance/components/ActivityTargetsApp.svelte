<script lang="ts">
	/**
	 * Activity targets (Reports app): the tree of the caller's scope as indented rows and the open member's six
	 * metrics beside it, for this month or this financial-year quarter; "Set targets" is the grid of one month.
	 * The open member is `page.state`, never the address bar.
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ListRow, PaneHeader } from '#lib/components/data/index.ts';
	import { EmptyState, Progress } from '#lib/components/ui/index.ts';
	import { canSee, NAV_ROUTES } from '#lib/config/nav.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { calendarAt, quarterName } from '#lib/utils/business-calendar.ts';
	import { formatPeriodLong } from '#lib/utils/format.ts';
	import { activityGridQuery } from '../queries';
	import { METRICS, metricValue, quarterPeriod, targetsMet } from '../view-models';
	import SetActivityTargetsGrid from './SetActivityTargetsGrid.svelte';

	let { view }: { view: 'month' | 'quarter' | 'set' } = $props();

	const calendar = calendarAt(new Date());
	const period = $derived(
		view === 'quarter' ? quarterPeriod(calendar.thisMonth) : calendar.thisMonth
	);
	const grid = activityGridQuery(() => (view === 'set' ? null : period));
	const maySet = $derived(canSee(session.capabilities, NAV_ROUTES.reportsActivityTargetsSet));
	const sections = $derived([
		...(['month', 'quarter'] as const).map((v) => ({
			href: resolve('/(app)/reports/activity-targets/[view=targetview]', { view: v }),
			label: $_('activityTargets.views.view', { values: { view: v } })
		})),
		...(maySet
			? [
					{
						href: resolve('/(app)/reports/activity-targets/set'),
						label: $_('activityTargets.views.view', { values: { view: 'set' } })
					}
				]
			: []),
		...(canSee(session.capabilities, NAV_ROUTES.reportsTargets)
			? [{ href: resolve('/(app)/reports/targets'), label: $_('activityTargets.views.sales') }]
			: [])
	]);

	const selection = createPaneSelection('activity-targets');
	const open = $derived(grid.data?.members.find((m) => m.membership_id === selection.id));
	const heading = $derived(
		view === 'quarter'
			? $_('targets.quarter', { values: quarterName(calendar.thisMonth) })
			: formatPeriodLong(calendar.thisMonth)
	);
	const metricName = (metric: string) => $_('activityTargets.metric', { values: { metric } });
</script>

<svelte:head><title>{$_('activityTargets.pageTitle')}</title></svelte:head>
<PageHeader title={$_('targets.app')} />

{#snippet navPane()}
	<SectionNav items={sections} label={$_('activityTargets.views.label')} />
{/snippet}

{#snippet treeList()}
	<section
		aria-label={heading}
		class="flex h-full min-h-0 flex-col"
		data-testid="activity-targets-list"
	>
		<PaneHeader app="reports" title={heading} />
		<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto">
			<QueryState query={grid} noun="targets" isEmpty={(g) => g.members.length === 0}>
				{#snippet empty()}
					<EmptyState
						icon={TrendingUp}
						title={$_('activityTargets.empty.title')}
						description={$_('activityTargets.empty.description')}
					/>
				{/snippet}
				<ul class="m-0 list-none p-0">
					{#each grid.data?.members ?? [] as member (member.membership_id)}
						{@const count = targetsMet(member)}
						<li>
							<div class="tree-level" style:--depth={member.depth}>
								<ListRow
									onclick={() => selection.open(member.membership_id)}
									current={member.membership_id === selection.id}
								>
									{#snippet title()}{member.name}{/snippet}
									{#snippet sub()}{count.set === 0
											? $_('activityTargets.row.noTarget')
											: $_('activityTargets.row.met', { values: count })}{/snippet}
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
	{#if open}
		<DetailPane testId="activity-target-detail">
			{#snippet title()}{open.name}{/snippet}
			{#snippet meta()}{heading}{/snippet}
			<ul class="stack m-0 list-none p-4">
				{#each METRICS as metric (metric)}
					{@const target = open.targets[metric]}
					{@const achieved = open.achieved[metric] ?? 0}
					<li>
						{#if target}
							<Progress
								variant="meter"
								layout="inline"
								label={metricName(metric)}
								value={achieved}
								max={target}
								valueLabel={$_('activityTargets.detail.ofTarget', {
									values: {
										achieved: metricValue(metric, achieved),
										target: metricValue(metric, target)
									}
								})}
							/>
						{:else}
							<div class="flex items-baseline justify-between gap-3">
								<span>{metricName(metric)}</span>
								<span class="text-muted-foreground tabular-nums">
									{$_(
										target === 0
											? 'activityTargets.detail.ofTarget'
											: 'activityTargets.detail.noTarget',
										{
											values: {
												achieved: metricValue(metric, achieved),
												target: metricValue(metric, 0)
											}
										}
									)}
								</span>
							</div>
						{/if}
					</li>
				{/each}
			</ul>
		</DetailPane>
	{:else}
		<EmptyState
			icon={TrendingUp}
			title={$_('activityTargets.pick.title')}
			description={$_('activityTargets.pick.description')}
		/>
	{/if}
{/snippet}

<div data-app-fit>
	{#if view === 'set'}
		<AppFrame nav={navPane}>
			{#snippet list()}<SetActivityTargetsGrid {calendar} />{/snippet}
		</AppFrame>
	{:else}
		<AppFrame
			nav={navPane}
			list={treeList}
			detail={detailPane}
			bind:detailOpen={selection.detailOpen}
			detailTitle={$_('activityTargets.detail.title')}
		/>
	{/if}
</div>

<style>
	.tree-level {
		--depth: 0;

		padding-inline-start: calc(var(--spacing-4) * var(--depth));
	}
</style>
