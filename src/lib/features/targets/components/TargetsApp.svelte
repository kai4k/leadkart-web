<script lang="ts">
	/**
	 * The Targets report (Reports app): an AppFrame of section nav (This month, Quarter, Set targets), the tree of
	 * the caller's scope as indented rows with a meter each, and the open member beside it. The tree is Go's: the
	 * caller's own tree first, each row the roll-up of the member's team through the reporting tree (a rep sees only
	 * themself). The open member is `page.state`, never the address bar (a membership id stays out of the URL).
	 * "Set targets" is the grid of one month, with no detail pane; it exists for a caller who holds
	 * `orders.targets.manage`.
	 */
	import { resolve } from '$app/paths';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ListRow } from '#lib/components/data/index.ts';
	import { AppPebble, Badge, EmptyState, Progress } from '#lib/components/ui/index.ts';
	import { APP_ICONS } from '#lib/config/nav-icons.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { formatMonthLong } from '#lib/utils/format.ts';
	import { targetsBoardQuery } from '../queries';
	import {
		TARGET_VIEWS,
		elapsedShare,
		quarterOf,
		targetRow,
		viewRange,
		type TargetView
	} from '../view-models';
	import SetTargetsGrid from './SetTargetsGrid.svelte';
	import TargetDetail from './TargetDetail.svelte';

	let { view }: { view: TargetView } = $props();

	// the page's "now" is fixed per visit: a month turning over under an open page is a reload
	const now = new Date();
	const range = $derived(viewRange(view, now));
	const board = targetsBoardQuery(() => (view === 'set' ? null : range));
	const mayManage = $derived(session.can(P.ordersTargetsManage));

	const sections = $derived(
		(Object.keys(TARGET_VIEWS) as TargetView[])
			.filter((v) => v !== 'set' || mayManage)
			.map((v) => ({
				href: resolve('/(app)/reports/targets/[view=targetview]', { view: v }),
				label: TARGET_VIEWS[v].label
			}))
	);

	const selection = createPaneSelection('targets');
	const open = $derived(board.data?.nodes.find((n) => n.membership_id === selection.id));
	const share = $derived(elapsedShare(range, now));
	const heading = $derived(view === 'quarter' ? quarterOf(now).label : formatMonthLong(now));
</script>

<svelte:head><title>Targets · LeadKart</title></svelte:head>
<PageHeader title="Reports" />

{#snippet navPane()}<SectionNav items={sections} label="Targets views" />{/snippet}

{#snippet treeList()}
	<section aria-label={heading} class="flex h-full min-h-0 flex-col" data-testid="targets-list">
		<header class="bg-card border-border flex shrink-0 items-center gap-2 border-b p-3">
			<AppPebble app="reports" icon={APP_ICONS.reports} size="xs" />
			<h2 class="h6 min-w-0 flex-1 truncate">{heading}</h2>
			{#if board.data}<Badge size="sm" variant="neutral">{board.data.basis}</Badge>{/if}
		</header>
		<div data-part="rows" class="min-h-0 flex-1 overflow-y-auto">
			<QueryState query={board} noun="targets" isEmpty={(b) => b.nodes.length === 0}>
				{#snippet empty()}
					<EmptyState
						icon={TrendingUp}
						title="No targets yet"
						description="Targets of your team appear here once they are set."
					/>
				{/snippet}
				{#snippet children(b)}
					<ul class="m-0 list-none p-0">
						{#each b.nodes as node (node.membership_id)}
							{@const row = targetRow(node, share)}
							<li data-testid={`target-row-${node.membership_id}`}>
								<div style:padding-inline-start="{row.depth}rem">
									<ListRow
										onclick={() => selection.open(node.membership_id)}
										current={node.membership_id === selection.id}
									>
										{#snippet title()}{row.name}{/snippet}
										{#snippet sub()}{row.toGoLabel ?? 'No target set'}{/snippet}
										{#snippet amount()}{row.percent === null ? '' : `${row.percent}%`}{/snippet}
									</ListRow>
									{#if row.targetPaise !== null && row.targetPaise > 0}
										<div class="px-3 pb-2">
											<Progress
												variant="meter"
												layout="inline"
												label={row.amountLabel}
												value={row.achievedPaise}
												max={row.targetPaise}
												valueLabel={`${row.percent}%`}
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
		{#key open.membership_id}<TargetDetail node={open} {range} {now} />{/key}
	{:else}
		<EmptyState
			icon={TrendingUp}
			title="Pick a member"
			description="Their target, what they achieved and what is to go open here."
		/>
	{/if}
{/snippet}

<div data-app-fit>
	{#if view === 'set'}
		<AppFrame nav={navPane}>
			{#snippet list()}<SetTargetsGrid {now} />{/snippet}
		</AppFrame>
	{:else}
		<AppFrame
			nav={navPane}
			list={treeList}
			detail={detailPane}
			bind:detailOpen={selection.detailOpen}
			detailTitle="Target"
		/>
	{/if}
</div>
