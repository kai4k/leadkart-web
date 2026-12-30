<script lang="ts">
	/**
	 * One task in the detail pane: what it is, who holds it, when it is due and the lead it belongs to. The footer
	 * carries the moves Go's state machine and the caller's permissions allow (view-model); Go decides each one (409 when
	 * the task has already finished).
	 */
	import { _ } from 'svelte-i18n';
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import {
		Badge,
		Button,
		ConfirmDialog,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState, ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { createCommandSubmit, createRowSubmit } from '#lib/api/command-submit.ts';
	import { ConflictError } from '#lib/api/api-errors.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import {
		approveTaskMutation,
		cancelTaskMutation,
		completeTaskMutation,
		returnTaskMutation,
		submitTaskMutation,
		startTaskMutation,
		taskQuery
	} from '../queries';
	import { REASON_MAX_BYTES, type WorkItem } from '../schemas';
	import {
		PRIORITY_LABEL,
		TASK_REFUSED,
		taskActions,
		taskStateBadge,
		TYPE_LABEL
	} from '../view-models';
	import ReassignTaskDialog from './ReassignTaskDialog.svelte';
	import ReviewHistory from './ReviewHistory.svelte';
	import TaskHistoryDialog from './TaskHistoryDialog.svelte';

	let { id }: { id: string } = $props();

	const query = taskQuery(() => id);
	const can = $derived({
		manage: session.canAny(P.tasksManage),
		reassign: session.canAny(...ACTION.taskReassign)
	});
	const names = memberNamesQuery(() => {
		const task = query.data;
		return task
			? [
					task.assigned_to_membership_id,
					task.assigned_by_membership_id,
					task.created_by_membership_id
				]
			: [];
	});
	const nameOf = (memberId: string) => attributionName(names.data ?? new Map(), memberId);

	const start = startTaskMutation();
	const complete = completeTaskMutation();
	const cancel = cancelTaskMutation();
	const REVIEW_DIALOG = {
		submit: {
			title: 'Submit for review',
			confirm: 'Submit',
			label: 'Note (optional)',
			variant: 'default'
		},
		approve: {
			title: 'Approve',
			confirm: 'Approve',
			label: 'Comment (optional)',
			variant: 'default'
		},
		return: {
			title: 'Return the task',
			confirm: 'Return',
			label: 'What to change (required)',
			variant: 'danger'
		}
	} as const;
	/** Which review move is being confirmed. */
	let reviewing = $state<keyof typeof REVIEW_DIALOG>('submit');
	const reviewDialog = createDialogState();
	const reviews = {
		submit: createCommandSubmit(submitTaskMutation(), () => reviewDialog.open),
		approve: createCommandSubmit(approveTaskMutation(), () => reviewDialog.open),
		return: createCommandSubmit(returnTaskMutation(), () => reviewDialog.open)
	};
	function review(move: keyof typeof REVIEW_DIALOG) {
		reviewing = move;
		reviewDialog.show();
	}
	const me = $derived(session.principal?.membershipId ?? '');
	const submitStart = createRowSubmit(start, () => query.data);
	const submitComplete = createRowSubmit(complete, () => query.data);

	const completeDialog = createDialogState();
	const cancelDialog = createDialogState();
	const submitCancel = createCommandSubmit(cancel, () => cancelDialog.open);
	const reassignDialog = createDialogState();
	const historyDialog = createDialogState();
	useResetOnChange(() => cancelDialog.open, cancel);

	// a failure is reported by the global mutation handler (a toast); the screen re-reads the task
	async function startTask() {
		try {
			await submitStart({ id });
		} catch {
			/* reported */
		}
	}
	async function completeTask() {
		try {
			await submitComplete({ id });
			completeDialog.onOpenChange(false);
		} catch (error) {
			// the task finished meanwhile: the question no longer applies
			if (error instanceof ConflictError) completeDialog.onOpenChange(false);
		}
	}

	function facts(task: WorkItem): DescriptionItem[] {
		return [
			{ label: 'Assignee', value: nameOf(task.assigned_to_membership_id) },
			{ label: 'Assigned by', value: nameOf(task.assigned_by_membership_id) },
			{ label: 'Due', value: formatDateTime(task.due_at) },
			{ label: 'Priority', value: PRIORITY_LABEL[task.priority] },
			{ label: 'Type', value: TYPE_LABEL[task.type] },
			{ label: 'Created by', value: nameOf(task.created_by_membership_id) },
			...(task.completed_at ? [{ label: 'Done', value: formatDateTime(task.completed_at) }] : []),
			...(task.cancelled_at
				? [{ label: 'Cancelled', value: formatDateTime(task.cancelled_at) }]
				: []),
			...(task.cancellation_reason
				? [
						{
							label: 'Why cancelled',
							value: task.cancellation_reason,
							span: 2 as const,
							multiline: true
						}
					]
				: []),
			...(task.description
				? [{ label: 'Details', value: task.description, span: 2 as const, multiline: true }]
				: [])
		];
	}

	// the lead this task was raised for, for a caller who may open leads
	const related = (task: WorkItem) =>
		task.lead_id && session.canAny(P.crmLeadsRead)
			? [
					{
						href: resolve('/(app)/leads/[id=uuid]', { id: task.lead_id }),
						label: 'The lead it is for',
						app: 'leads' as const
					}
				]
			: [];
</script>

<QueryState {query} noun="task" notFound="This task doesn't exist or you don't have access.">
	{#snippet children(task)}
		{@const status = taskStateBadge(task.state)}
		{@const moves = taskActions(task.state, can, {
			required: task.review_required ?? false,
			mine: task.assigned_to_membership_id === me,
			reviewer: task.reviewer_membership_id === me
		})}
		<DetailPane testId="task-detail" footer={moves.length > 0 ? taskFooter : undefined}>
			{#snippet title()}{task.title}{/snippet}
			{#snippet meta()}<p>{$_('pages.task.title')} · {formatDateTime(task.created_at)}</p>{/snippet}
			{#snippet badge()}<Badge variant={status.variant}>{status.label}</Badge>{/snippet}

			<DescriptionList items={facts(task)} />

			<div>
				<Button variant="ghost" size="sm" onclick={() => historyDialog.show()}>
					Who has held it
				</Button>
			</div>

			{#if task.review_required}
				<ReviewHistory taskId={task.id} />
			{/if}

			<LinkedRecords label="Related records" items={related(task)} />
		</DetailPane>

		{#snippet taskFooter()}
			{#if moves.includes('cancel')}
				<Button variant="ghost" onclick={() => cancelDialog.show()}>Cancel task</Button>
			{/if}
			<span class="flex gap-2">
				{#if moves.includes('reassign')}
					<Button variant="secondary" onclick={() => reassignDialog.show()}>Reassign</Button>
				{/if}
				{#if moves.includes('start')}
					<Button variant="secondary" loading={start.isPending} onclick={startTask}>Start</Button>
				{/if}
				{#if moves.includes('complete')}
					<Button onclick={() => completeDialog.show()}>Mark done</Button>
				{/if}
				{#if moves.includes('submit')}
					<Button onclick={() => review('submit')}>Submit for review</Button>
				{/if}
				{#if moves.includes('return')}
					<Button variant="secondary" onclick={() => review('return')}>Return</Button>
				{/if}
				{#if moves.includes('approve')}
					<Button onclick={() => review('approve')}>Approve</Button>
				{/if}
			</span>
		{/snippet}

		<TaskHistoryDialog
			bind:open={historyDialog.open}
			onOpenChange={historyDialog.onOpenChange}
			taskId={task.id}
			title="Who has held it"
		/>
	{/snippet}
</QueryState>

<ConfirmDialog
	bind:open={completeDialog.open}
	onOpenChange={completeDialog.onOpenChange}
	title="Mark done"
	description="A finished task cannot be reopened."
	confirmLabel="Mark done"
	loading={complete.isPending}
	onConfirm={completeTask}
/>

<ReasonConfirmDialog
	bind:open={cancelDialog.open}
	onOpenChange={cancelDialog.onOpenChange}
	title="Cancel task"
	description="A cancelled task cannot be reopened. Say why."
	variant="danger"
	confirmLabel="Cancel task"
	reasonLabel="Reason (required, audited)"
	reasonRequired
	reasonMaxLength={REASON_MAX_BYTES}
	reasonMaxBytes={REASON_MAX_BYTES}
	messages={{
		failed: $_('reasonConfirm.cancelTask.failed'),
		forbidden: $_('reasonConfirm.cancelTask.forbidden'),
		notFound: $_('reasonConfirm.cancelTask.notFound'),
		conflict: $_('reasonConfirm.cancelTask.conflict')
	}}
	onConfirm={async (reason) => {
		await submitCancel({ id, reason });
	}}
/>

<ReasonConfirmDialog
	bind:open={reviewDialog.open}
	onOpenChange={reviewDialog.onOpenChange}
	title={REVIEW_DIALOG[reviewing].title}
	variant={REVIEW_DIALOG[reviewing].variant}
	confirmLabel={REVIEW_DIALOG[reviewing].confirm}
	reasonLabel={REVIEW_DIALOG[reviewing].label}
	reasonRequired={reviewing === 'return'}
	reasonMaxLength={REASON_MAX_BYTES}
	reasonMaxBytes={REASON_MAX_BYTES}
	messages={{
		failed: TASK_REFUSED,
		forbidden: 'You cannot do this to this task.',
		notFound: "This task doesn't exist or you don't have access.",
		conflict: 'The task changed meanwhile. Check it and try again.'
	}}
	onConfirm={async (reason) => {
		await reviews[reviewing]({ id, reason });
	}}
/>

{#if can.reassign}
	<ReassignTaskDialog
		taskId={id}
		holder={query.data?.assigned_to_membership_id}
		bind:open={reassignDialog.open}
		onOpenChange={reassignDialog.onOpenChange}
	/>
{/if}
