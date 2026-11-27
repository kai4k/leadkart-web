<script lang="ts">
	import { _ } from 'svelte-i18n';
	import { page } from '$app/state';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { plainTitle } from '#lib/utils/page-title.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { Alert, Skeleton } from '#lib/components/ui/index.ts';
	import { userDetailQuery } from '#lib/features/users/queries.ts';
	import { createMemberPermissions } from '#lib/features/users/member-permissions.svelte.ts';
	import { displayName } from '#lib/features/auth/view-models.ts';
	import { HandoverLeadsPanel } from '#lib/features/leads/index.ts';
	import { TasksHandoverPanel } from '#lib/features/tasks/index.ts';

	/**
	 * A leaver's work (ADR 0076 L3-L6, G4e): deactivation never moved their leads or open tasks, so they wait here
	 * until a team lead reassigns them. The member id is the route; each kind is read in the caller's scope and shown
	 * to a caller who may read and reassign it.
	 */
	const may = createMemberPermissions();
	const membershipId = $derived(page.params.id ?? '');
	const userQuery = userDetailQuery(() => membershipId);
	const user = $derived(userQuery.data ?? null);

	const crumbs = $derived([
		{ label: $_('pages.crumbs.settings') },
		{ href: '/settings/users', label: $_('nav.items.team') },
		{
			href: `/settings/users/${membershipId}`,
			label: user ? displayName(user) : $_('pages.member.fallbackTitle')
		},
		{ label: $_('pages.handover.crumb') }
	]);
</script>

<svelte:head>
	<title>{user ? plainTitle(displayName(user)) : 'Member'} · Handover · LeadKart</title>
</svelte:head>

<div class="stack stack-relaxed">
	<PageHeader
		title={$_('pages.handover.title')}
		description={$_('pages.handover.description')}
		{crumbs}
	/>

	{#if !may.handover}
		<!-- the page lists the leaver's work and moves it: leads need crm.leads.read + assign, tasks tasks.work_items.read + reassign -->
		<Alert variant="warning" title={$_('common.query.noAccess')}>
			{$_('pages.handover.noAccess')}
		</Alert>
	{:else}
		<QueryState query={userQuery} noun="member">
			{#snippet skeleton()}
				<Skeleton class="h-32 w-full rounded-md" />
			{/snippet}
			{#snippet children(member)}
				{#if may.handoverLeads}
					<HandoverLeadsPanel membershipId={member.membership_id} name={displayName(member)} />
				{/if}
				{#if may.handoverTasks}
					<TasksHandoverPanel membershipId={member.membership_id} name={displayName(member)} />
				{/if}
			{/snippet}
		</QueryState>
	{/if}
</div>
