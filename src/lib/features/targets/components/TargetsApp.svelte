<script lang="ts">
	/**
	 * The Targets report (Reports app): an AppFrame of section nav (This month, Quarter, Set targets), the tree of
	 * the caller's scope as indented rows with a meter each, and the open member beside it. The tree is Go's: the
	 * caller's own tree first, each row the roll-up of the member's team through the reporting tree (a rep sees only
	 * themself). The open member is `page.state`, never the address bar (a membership id stays out of the URL).
	 * "This month" and the quarter are the company's business calendar (`calendarAt`), the same on the server render
	 * and in any browser zone. "Set targets" is the grid of one month, with no detail pane; it exists for a caller who
	 * holds `orders.targets.manage` (its route is guarded the same way).
	 *
	 * The tree has the shared list toolbar (`TARGETS_LIST`): name search, achievement band (URL), team (a member, page
	 * state, for a caller with a team) and sort, all over the rows already loaded.
	 */
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import type { Component } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ListRow, ListToolbar, PaneHeader } from '#lib/components/data/index.ts';
	import type { FilterBarField, MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import { Badge, Button, EmptyState, Progress } from '#lib/components/ui/index.ts';
	import { canSee, NAV_ROUTES } from '#lib/config/nav.ts';
	import { createListState, createPaneSelection, type ListState } from '#lib/hooks/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { nameMemberFilters } from '#lib/features/users/index.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { formatPeriodLong } from '#lib/utils/format.ts';
	import { TARGETS_LIST, type TargetsPage, type TargetsUrl } from '../list-config';
	import { targetsBoardQuery } from '../queries';
	import {
		TARGET_VIEWS,
		calendarAt,
		elapsedShare,
		quarterName,
		targetList,
		targetRow,
		viewRange,
		type TargetView
	} from '../view-models';
	import SetTargetsGrid from './SetTargetsGrid.svelte';
	import TargetDetail from './TargetDetail.svelte';

	let {
		view,
		listState,
		memberField
	}: {
		view: TargetView;
		/** the list's state, owned by the page so Back restores it (`export const snapshot`) */
		listState?: ListState<TargetsUrl, TargetsPage>;
		/** the field the team filter is picked with (`MemberFilterField`, handed in by the page) */
		memberField?: Component<MemberFieldProps>;
	} = $props();

	// svelte-ignore state_referenced_locally
	const list = listState ?? createListState(TARGETS_LIST);

	// the company's calendar is fixed per visit: a month turning over under an open page is a reload
	const calendar = calendarAt(new Date());
	const range = $derived(viewRange(view, calendar));
	const board = targetsBoardQuery(() => (view === 'set' ? null : range));
	const maySet = $derived(canSee(session.capabilities, NAV_ROUTES.reportsTargetsSet));

	const activity = $derived(
		canSee(session.capabilities, NAV_ROUTES.reportsActivityTargets)
			? [
					{
						href: resolve('/(app)/reports/activity-targets'),
						label: $_('targets.views.activity')
					}
				]
			: []
	);
	const sections = $derived([
		...TARGET_VIEWS.filter((v) => v !== 'set' || maySet).map((v) => ({
			// month and quarter read the same list, so the band and sort in the query go along
			href:
				v === 'set'
					? resolve('/(app)/reports/targets/set')
					: resolve('/(app)/reports/targets/[view=targetview]', { view: v }) + page.url.search,
			label: $_('targets.views.view', { values: { view: v } })
		})),
		...activity
	]);

	const selection = createPaneSelection('targets');
	const open = $derived(board.data?.nodes.find((n) => n.membership_id === selection.id));
	const share = $derived(elapsedShare(range, calendar));

	// a team filter only for a caller who has someone under them in the tree
	const teamOffered = $derived(
		Boolean(memberField) && (board.data?.nodes.some((n) => n.depth > 0) ?? false)
	);
	nameMemberFilters(() => list.page);
	const fields = $derived<FilterBarField[]>(
		teamOffered && memberField
			? [
					...list.config.fields,
					{
						key: 'team',
						label: 'Team',
						type: 'member',
						member: { component: memberField, multiple: false }
					}
				]
			: list.config.fields
	);
	const rowsOf = (nodes: Parameters<typeof targetList>[0]) =>
		targetList(nodes, {
			team: list.page?.values.team,
			band: list.filters.filters.band,
			search: list.search.value,
			sort: list.sort.value
		});
	const shown = $derived(board.data ? rowsOf(board.data.nodes) : []);
	// why the list shows no row although the tree has some ('' while it shows one): a member picked for the team filter
	// need not be in the caller's tree
	const noMatch = $derived.by(() => {
		if (!board.data?.nodes.length || shown.length > 0) return '';
		const team = list.page?.values.team;
		return team && !board.data.nodes.some((n) => n.membership_id === team)
			? $_('targets.empty.outsideTeam')
			: $_('targets.empty.filtered');
	});
	function clearFilters() {
		list.search.value = '';
		list.page?.clearAll();
		list.filters.clearAll();
	}
	const heading = $derived(
		view === 'quarter'
			? $_('targets.quarter', { values: quarterName(calendar.thisMonth) })
			: formatPeriodLong(calendar.thisMonth)
	);
</script>

{#snippet savedViews()}
	<SavedViewsMenu {list} />
{/snippet}

<svelte:head><title>{$_('targets.pageTitle')}</title></svelte:head>
<PageHeader title={$_('targets.app')} />

{#snippet navPane()}<SectionNav items={sections} label={$_('targets.views.label')} />{/snippet}

{#snippet treeList()}
	<section aria-label={heading} class="flex h-full min-h-0 flex-col" data-testid="targets-list">
		<PaneHeader app="reports" title={heading}>
			{#snippet action()}
				{#if board.data}
					<Badge size="sm" variant="neutral">
						{$_('targets.basis', { values: { basis: board.data.basis } })}
					</Badge>
				{/if}
			{/snippet}
			<ListToolbar
				views={savedViews}
				search={{
					value: list.search.value,
					onSearch: (q) => (list.search.value = q),
					label: $_('targets.search')
				}}
				{fields}
				urlFilters={list.filters}
				pageFilters={list.page}
				sort={list.sort}
			/>
		</PaneHeader>
		<!-- outlives the rows: a live region that mounts with its text is often not read -->
		<p class="sr-only" role="status">{noMatch}</p>
		<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto">
			<QueryState query={board} noun="targets" isEmpty={(b) => b.nodes.length === 0}>
				{#snippet empty()}
					<EmptyState
						icon={TrendingUp}
						title={$_('targets.empty.title')}
						description={$_('targets.empty.description')}
					/>
				{/snippet}
				{#if noMatch}
					<EmptyState icon={TrendingUp} title={noMatch}>
						{#snippet action()}
							<Button size="sm" variant="secondary" onclick={clearFilters}>
								{$_('list.clearFilters')}
							</Button>
						{/snippet}
					</EmptyState>
				{/if}
				<ul class="m-0 list-none p-0">
					{#each shown as { node, depth } (node.membership_id)}
						{@const row = targetRow(node, share)}
						<li data-testid={`target-row-${node.membership_id}`}>
							<div class="tree-level" style:--depth={depth}>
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
