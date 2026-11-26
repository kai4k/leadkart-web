<script lang="ts">
	import { _ } from 'svelte-i18n';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	/**
	 * Lead detail page — header strip + tabs (Profile / Activity /
	 * Reminders / History).
	 *
	 * Composition only: every section is its own component, every fetch
	 * goes through TanStack hooks, every mutation lives in `queries.ts`.
	 */
	import { page } from '$app/state';
	import { Tabs, Skeleton, Button } from '#lib/components/ui/index.ts';
	import { Icon, Plus, Phone, Bell, UserCheck } from '#lib/icons/index.ts';
	import { useUrlTab } from '#lib/hooks/index.ts';
	import { leadDetailQuery, leadList } from '#lib/features/leads/queries.ts';
	import {
		LeadDetailHeader,
		LeadProfileCard,
		LeadComplianceCard,
		LogCallDialog,
		RemindersList,
		EditLeadDrawer,
		ReassignDialog,
		callEntry
	} from '#lib/features/leads/index.ts';
	import PagedTimeline from '#lib/components/data/PagedTimeline.svelte';
	import { assignmentEntry } from '#lib/utils/timeline-entry.ts';
	import { memberNamesQuery } from '#lib/features/users/queries.ts';
	import { attributionName } from '#lib/features/users/index.ts';
	import { getListErrorMessage } from '#lib/api/error-messages.ts';

	const id = $derived(page.params.id ?? '');
	const detail = $derived(leadDetailQuery(id));

	// URL-synced tab — `?tab=activity` deep-links into the call log, and
	// the browser back button restores the prior tab without a remount.
	const tab = useUrlTab('profile', ['profile', 'activity', 'reminders', 'history']);

	// Each list is asked for only while its tab is open.
	const calls = leadList(
		'calls',
		() => id,
		() => tab.value === 'activity'
	);
	const reminders = leadList(
		'reminders',
		() => id,
		() => tab.value === 'reminders'
	);
	const reminderTrail = leadList(
		'reminderAssignments',
		() => id,
		() => tab.value === 'reminders'
	);
	const assignments = leadList(
		'assignments',
		() => id,
		() => tab.value === 'history'
	);

	// Everyone the open tab names, resolved in ONE `GET /users/names` call (an id is asked for once).
	const names = memberNamesQuery(() =>
		[
			...calls.items.map((c) => c.logged_by_membership_id),
			...reminders.items.flatMap((r) => [
				r.assigned_to_membership_id,
				r.responsible_membership_id ?? ''
			]),
			...[...reminderTrail.items, ...assignments.items].flatMap((a) => [
				a.previous_assignee_membership_id ?? '',
				a.assignee_membership_id,
				a.assigned_by_membership_id
			])
		].filter(Boolean)
	);
	const nameOf = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	let editOpen = $state(false);
	let reassignOpen = $state(false);
	let logCallOpen = $state(false);

	const detailErrorCopy = $derived.by(() => {
		const err = detail.error;
		if (!err) return '';
		return getListErrorMessage(err, 'this lead', 'This lead is no longer available.') ?? '';
	});
</script>

<svelte:head><title>Lead · LeadKart</title></svelte:head>

<div class="stack stack-relaxed">
	{#if detail.isPending}
		<PageHeader title={$_('pages.lead.fallbackTitle')} />
		<div class="stack stack-tight">
			<Skeleton class="h-8 w-1/3 rounded" />
			<Skeleton class="h-4 w-1/4 rounded" />
		</div>
	{:else if detail.isError}
		<PageHeader title={$_('pages.lead.fallbackTitle')} />
		<div
			class="bg-destructive-soft text-destructive border-destructive-indicator rounded-md border-s-4 p-4"
		>
			<p class="label">Couldn't load lead. {detailErrorCopy}</p>
		</div>
	{:else if detail.data}
		{@const lead = detail.data}
		<LeadDetailHeader
			{lead}
			onEdit={() => (editOpen = true)}
			onReassign={() => (reassignOpen = true)}
		/>

		<Tabs.Root value={tab.value} onValueChange={tab.set}>
			<Tabs.List>
				<Tabs.Trigger value="profile">Profile</Tabs.Trigger>
				<Tabs.Trigger value="activity">Activity</Tabs.Trigger>
				<Tabs.Trigger value="reminders">Reminders</Tabs.Trigger>
				<Tabs.Trigger value="history">History</Tabs.Trigger>
			</Tabs.List>

			<Tabs.Content value="profile">
				<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
					<LeadProfileCard {lead} />
					<LeadComplianceCard {lead} />
				</div>
			</Tabs.Content>

			<Tabs.Content value="activity">
				<div class="stack stack-relaxed">
					<div class="cluster cluster-spread">
						<h2 class="h5">Call history</h2>
						{#if session.canAny(...ACTION.leadManage)}
							<Button size="sm" onclick={() => (logCallOpen = true)}>
								<Icon icon={Plus} size="xs" /> Log call
							</Button>
						{/if}
					</div>
					<PagedTimeline
						list={calls}
						toEntry={(c) => callEntry(c, nameOf)}
						icon={Phone}
						noun="this lead's calls"
						emptyTitle="No calls logged"
						emptyDescription="Use “Log call” to record outcomes."
						testId="call-log-timeline"
					/>
				</div>
			</Tabs.Content>

			<Tabs.Content value="reminders">
				<div class="stack stack-relaxed">
					<RemindersList list={reminders} {nameOf} mayAct={session.canAny(...ACTION.leadManage)} />
					{#if reminderTrail.items.length > 0}
						<h2 class="h5">Reminder moves</h2>
						<PagedTimeline
							list={reminderTrail}
							toEntry={(a) => assignmentEntry(a, nameOf)}
							icon={Bell}
							noun="this lead's reminder moves"
							emptyTitle="No reminder moves"
							emptyDescription="Reminders have stayed with their first holder."
							testId="reminder-assignment-timeline"
						/>
					{/if}
				</div>
			</Tabs.Content>

			<Tabs.Content value="history">
				<PagedTimeline
					list={assignments}
					toEntry={(a) => assignmentEntry(a, nameOf)}
					icon={UserCheck}
					noun="this lead's history"
					emptyTitle="No reassignments"
					emptyDescription="The lead has only had its original owner."
					testId="assignment-history-timeline"
				/>
			</Tabs.Content>
		</Tabs.Root>

		<EditLeadDrawer {lead} bind:open={editOpen} onOpenChange={(o) => (editOpen = o)} />
		<ReassignDialog
			leadId={lead.id}
			bind:open={reassignOpen}
			onOpenChange={(o) => (reassignOpen = o)}
		/>
		<LogCallDialog
			leadId={lead.id}
			bind:open={logCallOpen}
			onOpenChange={(o) => (logCallOpen = o)}
		/>
	{/if}
</div>
