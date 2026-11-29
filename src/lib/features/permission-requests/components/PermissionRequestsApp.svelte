<script lang="ts">
	/**
	 * The Permission requests app: an AppFrame of section nav (My requests, Awaiting my decision), the keyset list
	 * of the open box and the request beside it. The route is `/permission-requests/{box}/{id?}`. Go sends a request's
	 * detail only to its requester or to someone who may deny it, so a request outside the caller's reach is the not-found
	 * state. Submitting needs `identity.meta.request_permission_elevation`; deciding is Go's rank rule, read from its answer.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { ListPane, ListRow } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Icon, Inbox, Plus } from '#lib/icons/index.ts';
	import { createDialogState, createPaneSelection } from '#lib/hooks/index.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { permissionDescription } from '#lib/features/roles/index.ts';
	import { permissionRequestDetailQuery, permissionRequestsList } from '../queries';
	import {
		PERMISSION_REQUEST_BOXES,
		permissionRequestRow,
		type PermissionRequestBox
	} from '../view-models';
	import CreatePermissionRequestSheet from './CreatePermissionRequestSheet.svelte';
	import PermissionRequestDetail from './PermissionRequestDetail.svelte';

	let { box, id }: { box: PermissionRequestBox; id?: string } = $props();

	const requests = permissionRequestsList(() => PERMISSION_REQUEST_BOXES[box].role);
	// who asked, for the approver's box: one names read for the page (a member who left still resolves)
	const names = memberNamesQuery(
		() => (box === 'queue' ? requests.items.map((r) => r.requester_membership_id) : []),
		() => box === 'queue'
	);
	const requesterOf = (membershipId: string) =>
		box === 'queue' ? attributionName(names.data ?? new Map(), membershipId) : undefined;

	// A link to one request opens in "My requests" (the route cannot know whose it is). The open request's own read
	// (the detail's, the same cache entry) says: someone else's request is the approver's, so it moves to that box.
	const open = permissionRequestDetailQuery(() => id ?? '');
	const me = $derived(session.principal?.membershipId);
	$effect(() => {
		const req = open.data;
		if (box !== 'mine' || !id || !req || !me || req.requester_membership_id === me) return;
		// not-a-guard: the request is someone else's, so it belongs in the approver's box
		void goto(
			resolve('/(app)/permission-requests/[box=requestbox]/[[id=uuid]]', { box: 'queue', id }),
			// the same entry moves box, and keeps the pane's history bookkeeping (createPaneSelection)
			{ replace: true, state: page.state }
		);
	});
	const create = createDialogState();
	// Go: submitting needs identity.meta.request_permission_elevation.
	const maySubmit = $derived(session.canAny(...ACTION.requestSubmit));

	const boxes = (Object.keys(PERMISSION_REQUEST_BOXES) as PermissionRequestBox[]).map((b) => ({
		href: resolve('/(app)/permission-requests/[box=requestbox]/[[id=uuid]]', { box: b }),
		label: PERMISSION_REQUEST_BOXES[b].label
	}));

	const listPath = $derived(
		resolve('/(app)/permission-requests/[box=requestbox]/[[id=uuid]]', { box })
	);
	const openPath = (requestId: string) =>
		resolve('/(app)/permission-requests/[box=requestbox]/[[id=uuid]]', { box, id: requestId });
	// the open request is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('permission-request', {
		id: () => id,
		path: (requestId) => (requestId ? openPath(requestId) : listPath)
	});
</script>

<svelte:head><title>Permission requests · LeadKart</title></svelte:head>
<PageHeader title="Permission requests" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Permission request">
		{#snippet nav()}<SectionNav items={boxes} label="Permission request boxes" />{/snippet}

		{#snippet list()}
			<ListPane
				list={requests}
				app="settings"
				title={PERMISSION_REQUEST_BOXES[box].label}
				noun="permission requests"
				testId="permission-requests-list"
				rowKey={(r) => r.id}
				empty={box === 'queue'
					? { title: 'Inbox zero', description: 'No request is waiting on your decision.' }
					: {
							title: 'No requests yet',
							description: 'Ask for a time-bound permission when you need one.'
						}}
			>
				{#snippet action()}
					{#if maySubmit}
						<Button size="sm" onclick={() => create.show()}>
							<Icon icon={Plus} size="xs" /> Request permission
						</Button>
					{/if}
				{/snippet}
				{#snippet row(request)}
					{@const r = permissionRequestRow(
						request,
						permissionDescription(request.permission),
						requesterOf(request.requester_membership_id)
					)}
					<ListRow href={openPath(r.id)} onclick={selection.linkClick(r.id)} current={r.id === id}>
						{#snippet title()}{r.title}{/snippet}
						{#snippet sub()}{r.sub}{/snippet}
						{#snippet meta()}{r.meta}{/snippet}
						{#snippet amount()}<Badge variant={r.stateVariant} size="sm">{r.stateLabel}</Badge
							>{/snippet}
					</ListRow>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id}
				{#key id}<PermissionRequestDetail {id} />{/key}
			{:else}
				<EmptyState
					icon={Inbox}
					title="Pick a request"
					description="Its reason, duration and decision open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

<CreatePermissionRequestSheet
	bind:open={create.open}
	onOpenChange={create.onOpenChange}
	onCreated={(requestId) =>
		// not-a-guard: opens the request that was just made (Go answers its id, 201)
		void goto(
			`${resolve('/(app)/permission-requests/[box=requestbox]/[[id=uuid]]', { box: 'mine', id: requestId })}` as ResolvedPathname
		)}
/>
