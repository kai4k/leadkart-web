<script lang="ts">
	/** The team's day: the headline counts, one row per member and the member's figures beside it. */
	import ListPane from '#lib/components/data/ListPane.svelte';
	import StatusListRow from '#lib/components/data/StatusListRow.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { DatePicker, Select } from '#lib/components/form/index.ts';
	import { DescriptionList, EmptyState } from '#lib/components/ui/index.ts';
	import { dayStatus } from '#lib/features/attendance/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { Inbox } from '#lib/icons/index.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { TEAM_MEMBER_PANE } from '../panes';
	import { TODAY, teamTodayList } from '../queries';
	import { memberItems, summaryTiles, teamRow } from '../view-models';

	const STATUSES = ['working', 'not_started', 'on_leave', 'late', 'absent', 'present'] as const;
	const statusOptions = [
		{ value: '', label: 'Any status' },
		...STATUSES.map((value) => ({ value, label: dayStatus(value).label }))
	];
	const sortOptions = [
		{ value: 'name:asc', label: 'By name' },
		{ value: 'started:asc', label: 'Earliest start' },
		{ value: 'calls:desc', label: 'Most calls' },
		{ value: 'overdue:desc', label: 'Most overdue' }
	];

	let filter = $state({ ...TODAY });
	const team = teamTodayList(() => ({ ...filter }));
	const selection = createPaneSelection(TEAM_MEMBER_PANE);
	const open = $derived(team.items.find((r) => r.member.id === selection.id));
	const day = $derived(filter.date || businessDay(new Date()));
</script>

<PageHeader title="Team today" description={filter.date ? formatDate(filter.date) : 'Today'} />

<!-- A strip, not KPI tiles: nine tiles leave the list no room on a one-sheet page. -->
{#if team.meta}
	<dl
		class="material-tray rounded-card mb-3 flex flex-wrap gap-x-6 gap-y-1 px-4 py-2"
		data-testid="team-summary"
	>
		{#each summaryTiles(team.meta) as tile (tile.key)}
			<div class="flex items-baseline gap-2">
				<dt class="body-sm text-muted-foreground">{tile.label}</dt>
				<dd class="h6 m-0 tabular-nums">{tile.value}</dd>
			</div>
		{/each}
	</dl>
{/if}

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Member">
		{#snippet list()}
			<ListPane
				list={team}
				app="team"
				title="Team"
				noun="members"
				testId="team-today"
				rowKey={(r) => r.member.id}
				empty={{ title: 'No members', description: 'Your team shows here.' }}
				toolbar={filters}
			>
				{#snippet row(r)}
					<StatusListRow
						row={teamRow(r)}
						onclick={() => selection.open(r.member.id)}
						current={r.member.id === selection.id}
					/>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if open}
				<DetailPane testId="team-today-detail">
					{#snippet title()}{open.member.name}{/snippet}
					{#snippet meta()}<p>{formatDate(day)}</p>{/snippet}
					<DescriptionList items={memberItems(open)} />
				</DetailPane>
			{:else}
				<EmptyState icon={Inbox} title="Pick a member" description="Their day opens here." />
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#snippet filters()}
	<DatePicker
		label="Day"
		valueString={day}
		onValueStringChange={(v) => (filter.date = v === businessDay(new Date()) ? '' : v)}
	/>
	<Select label="Status" srLabel bind:value={filter.status} options={statusOptions} />
	<Select label="Sort" srLabel bind:value={filter.sort} options={sortOptions} />
{/snippet}
