<script lang="ts">
	/**
	 * What a member holds today, as lines for the mark-as-left dialog's tray (ADR 0077): their leads and their open
	 * tasks, each read in the caller's scope and only for a caller who may read and reassign it. Composed here, in
	 * the routes, because the leads and tasks features already depend on users; the lines are the users view model's.
	 */
	import { handoverSummaryQuery } from '#lib/features/leads/lead-handover-exports.ts';
	import { tasksSummaryQuery } from '#lib/features/tasks/task-handover-exports.ts';
	import { holdingsLines, type MemberHandover } from '#lib/features/users/index.ts';

	let { membershipId, leads, tasks }: MemberHandover = $props();

	const leadSummary = handoverSummaryQuery(() => (leads ? membershipId : ''));
	const taskSummary = tasksSummaryQuery(() => (tasks ? membershipId : ''));

	const lines = $derived(
		holdingsLines({
			leadsByStage: leads ? leadSummary.data?.leads_by_stage : undefined,
			reminders: leads ? leadSummary.data?.pending_reminders : undefined,
			openTasks: tasks ? taskSummary.data?.open : undefined
		})
	);
</script>

{#if lines.leads}
	<li data-testid="holdings-leads">{lines.leads}</li>
{/if}
{#if lines.tasks}
	<li data-testid="holdings-tasks">{lines.tasks}</li>
{/if}
