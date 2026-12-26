<script lang="ts">
	/** Leaderboard (Reports app): the period's ranking, paged; without the permission to see names, only the own place. */
	import { _ } from 'svelte-i18n';
	import { page } from '$app/state';
	import { InfiniteListFooter, ListRow } from '#lib/components/data/index.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import DateRangePicker from '#lib/components/form/DateRangePicker.svelte';
	import Select from '#lib/components/form/Select.svelte';
	import { EmptyState, StatCard } from '#lib/components/ui/index.ts';
	import { can, P, session } from '#lib/features/auth/index.ts';
	import { createInfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';
	import { createUrlFilters } from '#lib/hooks/use-url-filters.svelte.ts';
	import { TrendingUp } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { formatCount, formatDate } from '#lib/utils/format.ts';
	import { BOARD_METRICS, boardValue, leaderboardParams, PRESETS, today } from '../analytics-views';
	import { leaderboardRead } from '../queries';

	const urlFilters = createUrlFilters<{
		metric?: string;
		board?: string;
		from?: string;
		to?: string;
	}>({
		metric: { type: 'string', label: 'Metric' },
		board: { type: 'string', label: 'Board' },
		from: { type: 'string', label: 'From' },
		to: { type: 'string', label: 'To' }
	});
	const hasTeamBoard = $derived(can(session.capabilities, P.reportsPerformanceViewTeam));
	const params = $derived(leaderboardParams(page.url.searchParams, today(), hasTeamBoard));
	const board = createInfiniteList({ read: () => leaderboardRead(params) });
	const me = $derived(session.principal?.membershipId);
	const timeframe = $derived(`${formatDate(params.from)} – ${formatDate(params.to)}`);
</script>

<svelte:head><title>{$_('leaderboard.pageTitle')}</title></svelte:head>
<PageHeader title={$_('nav.items.reportsLeaderboard')} />

<div class="stack">
	<div class="flex flex-wrap items-end gap-3">
		<Select
			label={$_('leaderboard.metric')}
			value={params.metric}
			options={BOARD_METRICS.map((metric) => ({
				value: metric,
				label: $_('leaderboard.metrics', { values: { metric } })
			}))}
			onchange={(e) => urlFilters.setFilter('metric', e.currentTarget.value)}
		/>
		{#if hasTeamBoard}
			<Select
				label={$_('leaderboard.board')}
				value={params.board}
				options={[
					{ value: 'company', label: $_('leaderboard.company') },
					{ value: 'team', label: $_('leaderboard.team') }
				]}
				onchange={(e) => urlFilters.setFilter('board', e.currentTarget.value)}
			/>
		{/if}
		<DateRangePicker
			label={$_('leaderboard.period')}
			presets={PRESETS}
			valueString={{ start: params.from ?? '', end: params.to ?? '' }}
			onValueStringChange={(v) => urlFilters.setMany({ from: v.start, to: v.end })}
		/>
	</div>

	<QueryState query={board.query} noun="rows">
		{#if board.meta}
			{@const meta = board.meta}
			{@const metric = params.metric}
			{@const entries = board.items}
			<h2 class="h5">
				{metric === 'sales'
					? $_('leaderboard.salesBasis', { values: { basis: meta.basis } })
					: $_('leaderboard.metrics', { values: { metric } })}
			</h2>
			{#if meta.total === 0}
				<EmptyState
					icon={TrendingUp}
					title={$_('leaderboard.empty.title')}
					description={$_('leaderboard.empty.description')}
				/>
			{:else}
				<p class="text-muted-foreground text-meta">
					{$_('leaderboard.total', { values: { total: meta.total } })}
				</p>
				{#if !meta.can_view_entries}
					<p class="text-muted-foreground">{$_('leaderboard.namesHidden')}</p>
				{/if}
			{/if}
			{#if entries.length > 0}
				<div
					class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3"
					data-testid="leaderboard-podium"
				>
					{#each entries.slice(0, 3) as entry (entry.membership_id)}
						<StatCard
							label={entry.membership_id === me
								? `${entry.name} (${$_('leaderboard.you')})`
								: entry.name}
							value={boardValue(metric, entry.value)}
							{timeframe}
							hint={$_('leaderboard.rank', { values: { rank: entry.rank } })}
							accent={entry.membership_id === me ? 'primary' : 'neutral'}
						/>
					{/each}
				</div>
				<ol class="m-0 list-none p-0" aria-label={$_('leaderboard.ranking')}>
					{#each entries.slice(3) as entry (entry.membership_id)}
						<li>
							<ListRow current={entry.membership_id === me}>
								{#snippet leading()}<span class="tabular-nums">
										{$_('leaderboard.rank', { values: { rank: entry.rank } })}
									</span>{/snippet}
								{#snippet title()}{entry.name}{entry.membership_id === me
										? ` (${$_('leaderboard.you')})`
										: ''}{/snippet}
								{#snippet amount()}{boardValue(metric, entry.value)}{/snippet}
							</ListRow>
						</li>
					{/each}
				</ol>
				<InfiniteListFooter list={board} />
			{/if}
			{#if meta.me}
				<p data-testid="leaderboard-me">
					{$_('leaderboard.youAre', {
						values: { rank: formatCount(meta.me.rank), of: formatCount(meta.me.of) }
					})}
					<span class="text-muted-foreground">
						{$_('leaderboard.yourValue', {
							values: { value: boardValue(metric, meta.me.value) }
						})}
					</span>
				</p>
			{/if}
		{/if}
	</QueryState>
</div>
