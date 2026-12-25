<script lang="ts">
	/**
	 * The tabs under a lead: calls, notes, reminders (pending, then closed), tasks and who has held the lead. Each list
	 * is asked for only while its tab is open, and everyone a tab names is resolved in ONE `GET /users/names` call.
	 * Every list is a `PagedList` / `PagedTimeline`, so each has its loading, failed and empty states. The Tasks tab
	 * is offered only with `tasks.work_items.read` (Go's gate on the task list).
	 */
	import { Bell, Icon, ListTodo, Phone, Plus, StickyNote, UserCheck } from '#lib/icons/index.ts';
	import PagedList from '#lib/components/data/PagedList.svelte';
	import PagedTimeline from '#lib/components/data/PagedTimeline.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { loadReasonConfirmDialog } from '#lib/components/feedback/lazy.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Badge, Button, Tabs } from '#lib/components/ui/index.ts';
	import { useUrlTab } from '#lib/hooks/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { taskStateLabel } from '#lib/features/tasks/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';

	import { formatDateTime } from '#lib/utils/format.ts';
	import { assignmentEntry } from '#lib/utils/timeline-entry.ts';
	import { leadList, reminderMutation } from '../queries';
	import { callEntry, noteEntry, reminderRow, type ReminderRowVm } from '../view-models';

	type Props = {
		leadId: string;
		/** may add notes, and set and close reminders */
		canManage: boolean;
		/** a lost lead takes no new reminder (409 `lead_terminal`): the button is not offered */
		canRemind: boolean;
		/** may log a call: the same, and the lead is still open (a converted or lost lead takes no more calls) */
		canLogCall: boolean;
		onLogCall: () => void;
		onSetReminder: () => void;
	};
	let { leadId, canManage, canRemind, canLogCall, onLogCall, onSetReminder }: Props = $props();

	const loadNoteDialog = () => import('./NoteDialog.svelte');
	let noting = $state(false);

	// own tasks need no permission; Go refuses the read inside another company
	const canSeeTasks = $derived(!session.inTenantContext);
	const tab = useUrlTab('activity', ['activity', 'notes', 'reminders', 'tasks', 'history']);
	// a `?tab=tasks` link opened by someone who may not read tasks shows the default tab
	const current = $derived(tab.value === 'tasks' && !canSeeTasks ? 'activity' : tab.value);
	const on = (name: string) => () => current === name;

	const calls = leadList('calls', () => leadId, on('activity'));
	const notes = leadList('notes', () => leadId, on('notes'));
	const reminders = leadList('reminders', () => leadId, on('reminders'));
	const closed = leadList('closedReminders', () => leadId, on('reminders'));
	const reminderTrail = leadList('reminderAssignments', () => leadId, on('reminders'));
	const tasks = leadList('tasks', () => leadId, on('tasks'));
	const assignments = leadList('assignments', () => leadId, on('history'));
	const record = leadList('record', () => leadId, on('history'));
	const loadTimeline = () =>
		import('#lib/features/audit/index.ts').then((m) => ({ default: m.ActivityTimeline }));

	const names = memberNamesQuery(() =>
		[
			...calls.items.map((c) => c.logged_by_membership_id),
			...notes.items.filter((n) => !n.by_name).map((n) => n.created_by_membership_id),
			...[...reminders.items, ...closed.items].flatMap((r) => [
				r.assigned_to_membership_id,
				r.responsible_membership_id ?? ''
			]),
			...tasks.items.map((t) => t.assigned_to_membership_id),
			...[...reminderTrail.items, ...assignments.items].flatMap((a) => [
				a.previous_assignee_membership_id ?? '',
				a.assignee_membership_id,
				a.assigned_by_membership_id ?? ''
			])
		].filter(Boolean)
	);
	const nameOf = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	const reminderAction = reminderMutation();
	let cancelling = $state<ReminderRowVm | null>(null);
</script>

{#snippet reminderItem(r: (typeof reminders.items)[number])}
	{@const row = reminderRow(r, nameOf)}
	<ListRow>
		{#snippet title()}{row.kind} · {formatDateTime(row.dueAt)}{/snippet}
		{#snippet sub()}{row.notes ?? row.holder}{/snippet}
		{#snippet meta()}
			{#if row.overdue}<Badge variant="danger">Overdue</Badge>
			{:else if row.closed}{row.outcome}{:else}{row.holder}{/if}
		{/snippet}
		{#snippet trailing()}
			{#if canManage && !row.closed}
				<span class="flex gap-1">
					<Button
						size="sm"
						variant="ghost"
						loading={reminderAction.isPending && reminderAction.variables?.id === row.id}
						onclick={() => reminderAction.mutate({ id: row.id, leadId })}
					>
						Mark sent
					</Button>
					<Button size="sm" variant="ghost" onclick={() => (cancelling = row)}>Cancel</Button>
				</span>
			{/if}
		{/snippet}
	</ListRow>
{/snippet}

<Tabs.Root value={current} onValueChange={tab.set}>
	<Tabs.List>
		<Tabs.Trigger value="activity">Calls</Tabs.Trigger>
		<Tabs.Trigger value="notes">Notes</Tabs.Trigger>
		<Tabs.Trigger value="reminders">Reminders</Tabs.Trigger>
		{#if canSeeTasks}<Tabs.Trigger value="tasks">Tasks</Tabs.Trigger>{/if}
		<Tabs.Trigger value="history">History</Tabs.Trigger>
	</Tabs.List>

	<Tabs.Content value="activity">
		<div class="stack">
			{#if canLogCall}
				<div>
					<Button size="sm" variant="secondary" onclick={onLogCall}>
						<Icon icon={Plus} size="xs" /> Log call
					</Button>
				</div>
			{/if}
			<PagedTimeline
				list={calls}
				toEntry={(c) => callEntry(c, nameOf)}
				icon={Phone}
				noun="this lead's calls"
				emptyTitle="No calls logged"
				emptyDescription="Log a call to record how it went."
				testId="call-log-timeline"
			/>
		</div>
	</Tabs.Content>

	<Tabs.Content value="notes">
		<div class="stack">
			{#if canManage}
				<div>
					<Button size="sm" variant="secondary" onclick={() => (noting = true)}>
						<Icon icon={Plus} size="xs" /> Add note
					</Button>
				</div>
			{/if}
			<PagedTimeline
				list={notes}
				toEntry={(n) => noteEntry(n, nameOf)}
				icon={StickyNote}
				noun="this lead's notes"
				emptyTitle="No notes"
				emptyDescription="Notes about this lead show here."
				testId="lead-notes"
			/>
		</div>
	</Tabs.Content>

	<Tabs.Content value="reminders">
		<div class="stack">
			{#if canRemind}
				<div>
					<Button size="sm" variant="secondary" onclick={onSetReminder}>
						<Icon icon={Plus} size="xs" /> Set reminder
					</Button>
				</div>
			{/if}
			<div data-testid="pending-reminders">
				<h3 class="h6">Pending</h3>
				<PagedList
					list={reminders}
					noun="this lead's reminders"
					empty={{
						icon: Bell,
						title: 'Nothing pending',
						description: 'No reminder is waiting on this lead.'
					}}
					rowKey={(r) => r.id}
					row={reminderItem}
				/>
			</div>
			<div data-testid="closed-reminders">
				<h3 class="h6">Closed</h3>
				<PagedList
					list={closed}
					noun="this lead's closed reminders"
					empty={{
						icon: Bell,
						title: 'Nothing closed yet',
						description: 'Sent and cancelled reminders show here.'
					}}
					rowKey={(r) => r.id}
					row={reminderItem}
				/>
			</div>
			<div>
				<h3 class="h6">Moves between people</h3>
				<PagedTimeline
					list={reminderTrail}
					toEntry={(a) => assignmentEntry(a, nameOf)}
					icon={Bell}
					noun="this lead's reminder moves"
					emptyTitle="No reminder moves"
					emptyDescription="Reminders have stayed with their first holder."
					testId="reminder-assignment-timeline"
				/>
			</div>
		</div>
	</Tabs.Content>

	{#if canSeeTasks}
		<Tabs.Content value="tasks">
			<PagedList
				list={tasks}
				noun="this lead's tasks"
				empty={{
					icon: ListTodo,
					title: 'No open tasks',
					description: 'Tasks about this lead show here until they are done.'
				}}
				rowKey={(t) => t.id}
				testId="lead-tasks"
			>
				{#snippet row(t)}
					<ListRow>
						{#snippet title()}{t.title}{/snippet}
						{#snippet sub()}{nameOf(t.assigned_to_membership_id)} · due {formatDateTime(
								t.due_at
							)}{/snippet}
						{#snippet meta()}
							<Badge variant={t.state === 'overdue' ? 'danger' : 'neutral'}>
								{taskStateLabel(t.state)}
							</Badge>
						{/snippet}
					</ListRow>
				{/snippet}
			</PagedList>
		</Tabs.Content>
	{/if}

	<Tabs.Content value="history">
		<div class="stack">
			<div>
				<h3 class="h6">Owners</h3>
				<PagedTimeline
					list={assignments}
					toEntry={(a) => assignmentEntry(a, nameOf)}
					icon={UserCheck}
					noun="this lead's history"
					emptyTitle="No reassignments"
					emptyDescription="The lead has only had its first owner."
					testId="assignment-history-timeline"
				/>
			</div>
			<div data-testid="lead-record-history">
				<h3 class="h6">Changes</h3>
				<LazyComponent
					load={loadTimeline}
					when={current === 'history'}
					onerror={() => tab.set('activity')}
					props={{ list: record }}
				/>
			</div>
		</div>
	</Tabs.Content>
</Tabs.Root>

<LazyComponent
	load={loadNoteDialog}
	when={noting}
	onerror={() => (noting = false)}
	props={{ leadId, open: noting, onOpenChange: (o: boolean) => (noting = o) }}
/>

<LazyComponent
	load={loadReasonConfirmDialog}
	when={cancelling !== null}
	onerror={() => (cancelling = null)}
	props={{
		open: cancelling !== null,
		onOpenChange: (o: boolean) => {
			if (!o) cancelling = null;
		},
		title: 'Cancel this reminder',
		description: 'It will not be sent. The reason stays on the lead.',
		confirmLabel: 'Cancel reminder',
		variant: 'danger',
		reasonLabel: 'Reason',
		messages: {
			failed: 'The reminder could not be cancelled. Try again.',
			forbidden: 'You cannot cancel this reminder.',
			notFound: 'This reminder is no longer available.'
		},
		onConfirm: async (reason: string) => {
			if (cancelling)
				await reminderAction.mutateAsync({ id: cancelling.id, leadId, cancel: { reason } });
		}
	}}
/>
