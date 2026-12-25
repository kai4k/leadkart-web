<script lang="ts">
	/** Recurring tasks: the series that create a task on each due day. The pane is state, so no id reaches the address. */
	import ListPane from '#lib/components/data/ListPane.svelte';
	import StatusListRow from '#lib/components/data/StatusListRow.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { Button, EmptyState } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { Icon, ListTodo, Plus } from '#lib/icons/index.ts';
	import { taskSeriesList } from '../queries';
	import { seriesRow } from '../view-models';
	import SeriesDetail from './SeriesDetail.svelte';
	import SeriesSheet from './SeriesSheet.svelte';

	const series = taskSeriesList(() => undefined);
	const names = memberNamesQuery(() => series.items.map((s) => s.assigned_to_membership_id));
	const holder = (id: string) => attributionName(names.data ?? new Map(), id);
	const selection = createPaneSelection('task-series');
	const mayManage = $derived(session.canAny(P.tasksManage));
	let creating = $state(false);
</script>

<svelte:head><title>Recurring tasks · LeadKart</title></svelte:head>
<PageHeader title="Recurring tasks" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Recurring task">
		{#snippet list()}
			<ListPane
				list={series}
				app="tasks"
				title="Recurring tasks"
				noun="recurring tasks"
				testId="task-series"
				rowKey={(s) => s.series_id}
				empty={{ title: 'Nothing recurs yet', description: 'Recurring tasks show here.' }}
				action={mayManage ? add : undefined}
			>
				{#snippet row(s)}
					<StatusListRow
						row={seriesRow(s, holder(s.assigned_to_membership_id))}
						onclick={() => selection.open(s.series_id)}
						current={s.series_id === selection.id}
					/>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if selection.id}
				{#key selection.id}<SeriesDetail id={selection.id} />{/key}
			{:else}
				<EmptyState
					icon={ListTodo}
					title="Pick a recurring task"
					description="When it repeats and who holds it open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#snippet add()}
	<Button size="sm" onclick={() => (creating = true)}>
		<Icon icon={Plus} size="xs" /> New
	</Button>
{/snippet}

{#if mayManage}
	<SeriesSheet bind:open={creating} onOpenChange={(o) => (creating = o)} />
{/if}
