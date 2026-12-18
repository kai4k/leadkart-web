<script lang="ts">
	import { resolve } from '$app/paths';
	import { Badge, Button } from '#lib/components/ui/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import HandoverPanel from '#lib/components/data/HandoverPanel.svelte';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { relativeTime } from '#lib/utils/format.ts';
	import { openTasksList, tasksSummaryQuery } from '../queries';
	import { tasksWaiting } from '../view-models';
	import type { WorkItem } from '../schemas';
	import HandoverDialog from '#lib/components/data/HandoverDialog.svelte';
	import { leaverSelection } from '#lib/components/data/handover-config.ts';
	import { taskHandover } from '../config';
	import TaskHistoryDialog from './TaskHistoryDialog.svelte';

	/**
	 * TasksHandoverPanel: a leaver's open tasks (ADR 0076 G4e), with what is waiting by state. The panel and the
	 * dialog are the shared handover ones; this is the task data and wording. A task made from a lead links to it.
	 */
	type Props = { membershipId: string; name: string };
	let { membershipId, name }: Props = $props();

	const list = openTasksList(() => membershipId);
	const summary = tasksSummaryQuery(() => membershipId);
	const history = createDialogState<WorkItem>();

	const waiting = $derived(summary.data ? tasksWaiting(summary.data) : null);

	const columns: DataTableColumn<WorkItem>[] = [
		{ id: 'title', header: 'Task', accessor: (t) => t.title, primary: true },
		{ id: 'state', header: 'State', accessor: (t) => t.state, cell: stateCell },
		{ id: 'due', header: 'Due', accessor: (t) => relativeTime(t.due_at), hideBelow: 'md' },
		{
			id: 'lead',
			header: 'Lead',
			accessor: (t) => (t.lead_id ? 'Open lead' : '—'),
			cell: leadCell,
			hideBelow: 'lg'
		},
		{ id: 'history', header: 'History', accessor: () => '', cell: historyCell, hideBelow: 'md' }
	];
</script>

{#snippet stateCell(task: WorkItem)}
	<Badge variant={task.state === 'overdue' ? 'danger' : 'neutral'} size="sm">{task.state}</Badge>
{/snippet}

{#snippet leadCell(task: WorkItem)}
	{#if task.lead_id}
		<!-- a link to the lead this task belongs to (it moves with the lead when the lead is reassigned) -->
		<Button variant="link" size="sm" href={resolve('/(app)/leads/[id=uuid]', { id: task.lead_id })}>
			Open lead
		</Button>
	{:else}
		—
	{/if}
{/snippet}

{#snippet historyCell(task: WorkItem)}
	<Button size="sm" variant="ghost" onclick={() => history.show(task)}>History</Button>
{/snippet}

<HandoverPanel
	{list}
	{columns}
	resetKey={membershipId}
	noun="tasks"
	{name}
	rowLabel={(t) => t.title}
	{waiting}
	mayAssign={session.canAny(...ACTION.taskReassign)}
>
	{#snippet dialog({ open, onOpenChange, ids })}
		<HandoverDialog
			{open}
			{onOpenChange}
			config={taskHandover}
			selection={leaverSelection(membershipId, name, ids)}
			rows={list.items}
		/>
	{/snippet}
</HandoverPanel>

{#if history.target}
	<TaskHistoryDialog
		bind:open={history.open}
		onOpenChange={history.onOpenChange}
		taskId={history.target.id}
		title={history.target.title}
	/>
{/if}
