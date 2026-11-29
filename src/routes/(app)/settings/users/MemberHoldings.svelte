<script lang="ts">
	/**
	 * What a member holds today, as lines for the deactivate dialog's tray (ADR 0077): their leads and their open
	 * tasks, each read in the caller's scope and only for a caller who may read and reassign it. Composed here, in
	 * the routes, because the leads and tasks features already depend on users.
	 */
	import { handoverSummaryQuery } from '#lib/features/leads/index.ts';
	import { tasksSummaryQuery } from '#lib/features/tasks/index.ts';
	import type { MemberHandover } from '#lib/features/users/index.ts';

	let { membershipId, leads, tasks }: MemberHandover = $props();

	const leadSummary = handoverSummaryQuery(() => (leads ? membershipId : ''));
	const taskSummary = tasksSummaryQuery(() => (tasks ? membershipId : ''));

	const leadCount = $derived(
		Object.values(leadSummary.data?.leads_by_stage ?? {}).reduce((sum, n) => sum + n, 0)
	);
	const reminders = $derived(leadSummary.data?.pending_reminders ?? 0);
	const openTasks = $derived(taskSummary.data?.open ?? 0);
	const followUps = $derived(
		reminders > 0 ? `, with ${reminders} follow-up${reminders === 1 ? '' : 's'}` : ''
	);
	const leadsLine = $derived(
		`${leadCount} ${leadCount === 1 ? 'lead' : 'leads'} move with them${followUps}`
	);
	const tasksLine = $derived(
		`${openTasks} open ${openTasks === 1 ? 'task' : 'tasks'} move with them`
	);
</script>

{#if leads && leadSummary.data && leadCount > 0}
	<li data-testid="holdings-leads">{leadsLine}</li>
{/if}
{#if tasks && taskSummary.data && openTasks > 0}
	<li data-testid="holdings-tasks">{tasksLine}</li>
{/if}
