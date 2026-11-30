<script lang="ts">
	/**
	 * The Targets report (Reports app): an AppFrame of section nav (This month, Quarter, Set targets), the tree of
	 * the caller's scope as indented rows with a meter each, and the open member beside it. The tree is Go's: the
	 * caller's own tree first, each row the roll-up of the member's team through the reporting tree (a rep sees only
	 * themself). The open member is `page.state`, never the address bar (a membership id stays out of the URL).
	 * "This month" and the quarter are the company's business calendar (`calendarAt`), the same on the server render
	 * and in any browser zone. "Set targets" is the grid of one month, with no detail pane; it exists for a caller who
	 * holds `orders.targets.manage` (its route is guarded the same way).
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ListRow } from '#lib/components/data/index.ts';
	import { AppPebble, Badge, EmptyState, Progress } from '#lib/components/ui/index.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { canSee, NAV_ROUTES } from '#lib/config/nav.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { formatPeriodLong } from '#lib/utils/format.ts';
	import { targetsBoardQuery } from '../queries';
	import {
		TARGET_VIEWS,
		calendarAt,
		elapsedShare,
		quarterName,
		targetRow,
		viewRange,
		type TargetView
	} from '../view-models';
	import SetTargetsGrid from './SetTargetsGrid.svelte';
	import TargetDetail from './TargetDetail.svelte';

	let { view }: { view: TargetView } = $props();

	// the company's calendar is fixed per visit: a month turning over under an open page is a reload
	const calendar = calendarAt(new Date());
	const range = $derived(viewRange(view, calendar));
	const board = targetsBoardQuery(() => (view === 'set' ? null : range));
	const maySet = $derived(canSee(session.capabilities, NAV_ROUTES.reportsTargetsSet));

	const sections = $derived(
		TARGET_VIEWS.filter((v) => v !== 'set' || maySet).map((v) => ({
			href:
				v === 'set'
					? resolve('/(app)/reports/targets/set')
					: resolve('/(app)/reports/targets/[view=targetview]', { view: v }),
			label: $_('targets.views.view', { values: { view: v } })
		}))
	);

	const selection = createPaneSelection('targets');
	const open = $derived(board.data?.nodes.find((n) => n.membership_id === selection.id));
	const share = $derived(elapsedShare(range, calendar));
	const heading = $derived(
		view === 'quarter'
			? $_('targets.quarter', { values: quarterName(calendar.thisMonth) })
			: formatPeriodLong(calendar.thisMonth)
	);
</script>

<svelte:head><title>{$_('targets.pageTitle')}</title></svelte:head>
<PageHeader title={$_('targets.app')} />

{#snippet navPane()}<SectionNav items={sections} label={$_('targets.views.label')} />{/snippet}

{#snippet treeList()}
	<section aria-label={heading} class="flex h-full min-h-0 flex-col" data-testid="targets-list">
		<header class="bg-card border-border flex shrink-0 items-center gap-2 border-b p-3">
			<AppPebble app="reports" icon={APP_ICONS.reports} size="xs" />
			<h2 class="h6 min-w-0 flex-1 truncate">{heading}</h2>
			{#if board.data}
				<Badge size="sm" variant="neutral">
					{$_('targets.basis', { values: { basis: board.data.basis } })}
				</Badge>
			{/if}
		</header>
		<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto">
			<QueryState query={board} noun="targets" isEmpty={(b) => b.nodes.length === 0}>
				{#snippet empty()}
					<EmptyState
						icon={TrendingUp}
						title={$_('targets.empty.title')}
						description={$_('targets.empty.description')}
					/>
				{/snippet}
				{#snippet children(b)}
					<ul class="m-0 list-none p-0">
						{#each b.nodes as node (node.membership_id)}
							{@const row = targetRow(node, share)}
							<li data-testid={`target-row-${node.membership_id}`}>
								<div class="tree-level" style:--depth={row.depth}>
									<ListRow
										onclick={() => selection.open(node.membership_id)}
										current={node.membership_id === selection.id}
									>
										{#snippet title()}{row.name}{/snippet}
										{#snippet sub()}{row.toGoLabel === null
												? $_('targets.row.noTarget')
												: $_('targets.row.toGo', { values: { amount: row.toGoLabel } })}{/snippet}
										{#snippet amount()}{row.percent === null
												? ''
												: $_('targets.row.percent', { values: { percent: row.percent } })}{/snippet}
									</ListRow>
									{#if row.targetPaise !== null && row.targetPaise > 0}
										<div class="px-3 pb-2">
											<Progress
												variant="meter"
												layout="inline"
												label={$_('targets.row.ofTarget', {
													values: { achieved: row.achievedLabel, target: row.targetLabel }
												})}
												value={row.achievedPaise}
												max={row.targetPaise}
												valueLabel={$_('targets.row.percent', { values: { percent: row.percent } })}
											/>
										</div>
									{/if}
								</div>
							</li>
						{/each}
					</ul>
				{/snippet}
			</QueryState>
		</div>
	</section>
{/snippet}

{#snippet detailPane()}
	{#if open}
		{#key open.membership_id}<TargetDetail node={open} {range} {calendar} />{/key}
	{:else}
		<EmptyState
			icon={TrendingUp}
			title={$_('targets.pick.title')}
			description={$_('targets.pick.description')}
		/>
	{/if}
{/snippet}

<div data-app-fit>
	{#if view === 'set'}
		<AppFrame nav={navPane}>
			{#snippet list()}<SetTargetsGrid {calendar} />{/snippet}
		</AppFrame>
	{:else}
		<AppFrame
			nav={navPane}
			list={treeList}
			detail={detailPane}
			bind:detailOpen={selection.detailOpen}
			detailTitle={$_('targets.detail.title')}
		/>
	{/if}
</div>

<style>
	/* the tree's indent: one spacing step per level below the root (a token, never a hand-picked rem); the row
	   sets its level with style:--depth */
	.tree-level {
		--depth: 0;

		padding-inline-start: calc(var(--spacing-4) * var(--depth));
	}
</style>
