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

	/**
	 * A leaver's leads (ADR 0076 L3-L6): deactivation never moved them, so they wait here until a team lead
	 * reassigns them. The member id is the route; the leads are read in the caller's scope.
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

	{#if !may.handoverLeads}
		<!-- the page lists the leaver's leads and moves them: it needs crm.leads.read and crm.leads.assign -->
		<Alert variant="warning" title={$_('common.query.noAccess')}>
			{$_('pages.handover.noAccess')}
		</Alert>
	{:else}
		<QueryState query={userQuery} noun="member">
			{#snippet skeleton()}
				<Skeleton class="h-32 w-full rounded-md" />
			{/snippet}
			{#snippet children(member)}
				<HandoverLeadsPanel membershipId={member.membership_id} name={displayName(member)} />
			{/snippet}
		</QueryState>
	{/if}
</div>
