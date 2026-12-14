<script lang="ts">
	/**
	 * The reporting hierarchy: a lazy tree beside the member picked from it. The top level (members nobody manages)
	 * is read first; a member's direct reports are read when it is expanded, each level keyset-paged by Go. Members
	 * whose manager has left are their own section until someone moves them. The picked member opens in the pane
	 * beside the tree as a history entry (Back closes it), never the URL (CLAUDE.md rule 10); on a phone it opens as the milk sheet.
	 */
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { Users } from '#lib/icons/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import type { MemberHandover } from '../types';
	import { MEMBER_PANE } from '../view-models-team';
	import MemberDetail from './MemberDetail.svelte';
	import OrgTreeNode from './OrgTreeNode.svelte';

	/** A leaver's leads and tasks, drawn by the page (see `MemberDetail`). */
	let {
		handover,
		holdings
	}: { handover?: Snippet<[MemberHandover]>; holdings?: Snippet<[MemberHandover]> } = $props();

	// the picked member: a history entry (Back closes it), the id never in the URL
	const selection = createPaneSelection(MEMBER_PANE);

	const crumbs = $derived([
		{ label: $_('pages.crumbs.settings') },
		{ href: '/settings/users', label: $_('nav.items.team') },
		{ label: $_('pages.hierarchy.crumb') }
	]);
</script>

<svelte:head>
	<title>Hierarchy · Team · LeadKart</title>
</svelte:head>

<PageHeader
	title={$_('pages.hierarchy.title')}
	description={$_('pages.hierarchy.description')}
	{crumbs}
/>

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Member">
		{#snippet list()}
			<div class="flex flex-col gap-4 p-3" data-testid="org-tree">
				<section aria-label="Reporting hierarchy" class="flex flex-col gap-2">
					<p class="text-muted-foreground text-meta">
						Members with no manager are at the top. Expand a member to see who reports to them.
					</p>
					<OrgTreeNode
						level={{ kind: 'roots' }}
						openId={selection.id}
						onOpen={selection.open}
						empty="No members at the top yet."
					/>
				</section>
				<section aria-label="Members whose manager has left" class="flex flex-col gap-2">
					<OrgTreeNode
						level={{ kind: 'leavers' }}
						openId={selection.id}
						onOpen={selection.open}
						empty={null}
						heading={{
							title: 'Manager has left',
							hint: "These members report to someone who has left. Move their line from the member's page."
						}}
					/>
				</section>
			</div>
		{/snippet}

		{#snippet detail()}
			{#if selection.id}
				{#key selection.id}<MemberDetail
						id={selection.id}
						onOpen={selection.drill}
						{handover}
						{holdings}
					/>{/key}
			{:else}
				<EmptyState
					icon={Users}
					title="Pick a member"
					description="Their roles, manager and reporting history open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>
