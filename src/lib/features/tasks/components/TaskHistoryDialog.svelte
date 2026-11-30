<script lang="ts">
	import { Dialog } from '#lib/components/ui/index.ts';
	import PagedTimeline from '#lib/components/data/PagedTimeline.svelte';
	import { UserCheck } from '#lib/icons/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { assignmentEntry } from '#lib/utils/timeline-entry.ts';
	import { taskAssignmentsList } from '../queries';

	/** Who held a task, newest first (`GET /tasks/work-items/{id}/assignments`), by name. Read while the dialog is open. */
	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		taskId: string;
		title: string;
	};
	let { open = $bindable(false), onOpenChange, taskId, title }: Props = $props();

	const list = taskAssignmentsList(() => (open ? taskId : ''));
	// one names call for the whole trail
	const names = memberNamesQuery(() =>
		list.items
			.flatMap((a) => [
				a.previous_assignee_membership_id ?? '',
				a.assignee_membership_id,
				a.assigned_by_membership_id ?? ''
			])
			.filter(Boolean)
	);
	const nameOf = (id: string) => attributionName(names.data ?? new Map(), id);
</script>

<Dialog.Root bind:open {onOpenChange}>
	<Dialog.Content size="lg">
		<Dialog.Header>
			<Dialog.Title class="h5 text-base">{title}</Dialog.Title>
		</Dialog.Header>
		<Dialog.Body>
			<PagedTimeline
				{list}
				toEntry={(a) => assignmentEntry(a, nameOf)}
				icon={UserCheck}
				noun="this task's history"
				emptyTitle="No reassignments"
				emptyDescription="The task has only had its original owner."
				testId="task-assignment-timeline"
			/>
		</Dialog.Body>
	</Dialog.Content>
</Dialog.Root>
