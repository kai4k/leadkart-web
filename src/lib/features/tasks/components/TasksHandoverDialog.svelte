<script lang="ts">
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import TransferDialog from '#lib/components/data/TransferDialog.svelte';
	import { createMemberPicker } from '#lib/features/users/index.ts';
	import { reassignTasksMutation } from '../queries';
	import { taskReassignSummary } from '../view-models';
	import type { WorkItem } from '../schemas';

	/**
	 * TasksHandoverDialog: give a leaver's open tasks to a new owner (ADR 0076 G4e). The dialog is the shared
	 * `TransferDialog`; this is the task wording and the task mutation. `taskIds` empty = every open task of the leaver.
	 */
	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		fromMembershipId: string;
		fromName: string;
		taskIds: readonly string[];
		/** The rows on screen, to name a skipped task. */
		rows: ReadonlyArray<WorkItem>;
	};
	let {
		open = $bindable(false),
		onOpenChange,
		fromMembershipId,
		fromName,
		taskIds,
		rows
	}: Props = $props();

	const mutation = reassignTasksMutation();
	useResetOnChange(() => open, mutation);
	const picker = createMemberPicker();

	async function onSubmit(values: { to: string; reason: string }) {
		const result = await mutation.mutateAsync(
			taskIds.length > 0
				? { to: values.to, reason: values.reason, taskIds }
				: { to: values.to, reason: values.reason, from: fromMembershipId }
		);
		return taskReassignSummary(result, rows);
	}

	const what = $derived(
		taskIds.length === 0
			? `every open task of ${fromName}`
			: `${taskIds.length} selected ${taskIds.length === 1 ? 'task' : 'tasks'} of ${fromName}`
	);
</script>

<TransferDialog
	bind:open
	{onOpenChange}
	title="Reassign tasks"
	description={`Give ${what} to a new owner. Each task keeps its history, and the move is recorded.`}
	submitLabel="Reassign"
	formId="tasks-handover-form"
	errorLines={{
		403: "You don't have permission to reassign these tasks.",
		404: 'These tasks could not be found.'
	}}
	{picker}
	{onSubmit}
/>
