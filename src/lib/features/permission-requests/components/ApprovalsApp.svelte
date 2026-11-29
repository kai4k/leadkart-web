<script lang="ts">
	/**
	 * The Approvals app: one inbox for every decision that goes up the reporting chain. An AppFrame of section nav
	 * (Permissions, Discounts, Write-offs; to decide and mine), the keyset list of the open box and the request beside
	 * it. The route is `/approvals/{box}/{kind}/{id?}`. Permission requests are Identity's (this feature); discount and
	 * write-off requests are Orders' (`features/approvals`). Go sends a request only to its requester or to someone who
	 * may decide it, so a request outside the caller's reach is the not-found state; what may be decided is Go's answer.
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
	import {
		ApprovalDetail,
		approvalRow,
		approvalsList,
		ORDER_APPROVAL_KINDS
	} from '#lib/features/approvals/index.ts';
	import { permissionRequestDetailQuery, permissionRequestsList } from '../queries';
	import {
		APPROVAL_KINDS,
		approvalSections,
		PERMISSION_REQUEST_BOXES,
		permissionRequestRow,
		type ApprovalKindPath,
		type PermissionRequestBox
	} from '../view-models';
	import CreatePermissionRequestSheet from './CreatePermissionRequestSheet.svelte';
	import PermissionRequestDetail from './PermissionRequestDetail.svelte';

	let { box, kind, id }: { box: PermissionRequestBox; kind: ApprovalKindPath; id?: string } =
		$props();

	const route = '/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]' as const;
	const isPermissions = $derived(kind === 'permissions');

	// ── permission requests (Identity) ──
	const requests = permissionRequestsList(
		() => PERMISSION_REQUEST_BOXES[box].role,
		() => isPermissions
	);
	// who asked, for the approver's box: one names read for the page (a member who left still resolves)
	const names = memberNamesQuery(
		() =>
			isPermissions && box === 'queue' ? requests.items.map((r) => r.requester_membership_id) : [],
		() => isPermissions && box === 'queue'
	);
	const requesterOf = (membershipId: string) =>
		box === 'queue' ? attributionName(names.data ?? new Map(), membershipId) : undefined;

	// A link to one request opens in "My requests" (the route cannot know whose it is). The open request's own read
	// (the detail's, the same cache entry) says: someone else's request is the approver's, so it moves to that box.
	const open = permissionRequestDetailQuery(() => (isPermissions ? (id ?? '') : ''));
	const me = $derived(session.principal?.membershipId);
	$effect(() => {
		const req = open.data;
		if (
			!isPermissions ||
			box !== 'mine' ||
			!id ||
			!req ||
			!me ||
			req.requester_membership_id === me
		)
			return;
		// not-a-guard: the request is someone else's, so it belongs in the approver's box
		void goto(
			resolve(route, { box: 'queue', kind, id }),
			// the same entry moves box, and keeps the pane's history bookkeeping (createPaneSelection)
			{ replace: true, state: page.state }
		);
	});
	const create = createDialogState();
	// Go: submitting needs identity.meta.request_permission_elevation.
	const maySubmit = $derived(session.canAny(...ACTION.requestSubmit));

	// ── discount and write-off requests (Orders) ──
	const orderKind = $derived(kind === 'permissions' ? 'discount' : ORDER_APPROVAL_KINDS[kind]);
	const orderRequests = approvalsList(
		() => (box === 'queue' ? 'to_decide' : 'mine'),
		() => orderKind,
		() => !isPermissions
	);

	const sections = approvalSections().map((s) => ({
		href: resolve(route, { box: s.box, kind: s.kind }),
		label: s.label
	}));

	const listPath = $derived(resolve(route, { box, kind }));
	const openPath = (requestId: string) => resolve(route, { box, kind, id: requestId });
	// the open request is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('approval', {
		id: () => id,
		path: (requestId) => (requestId ? openPath(requestId) : listPath)
	});
	const title = $derived(APPROVAL_KINDS[kind].boxLabel[box]);
	const empty = $derived(
		box === 'queue'
			? { title: 'Inbox zero', description: 'Nothing is waiting on your decision.' }
			: {
					title: 'No requests yet',
					description: APPROVAL_KINDS[kind].emptyMine
				}
	);
</script>

<svelte:head><title>Approvals · LeadKart</title></svelte:head>
<PageHeader title="Approvals" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Request">
		{#snippet nav()}<SectionNav items={sections} label="Approval boxes" />{/snippet}

		{#snippet list()}
			{#if isPermissions}
				<ListPane
					list={requests}
					app="settings"
					{title}
					noun="permission requests"
					testId="permission-requests-list"
					rowKey={(r) => r.id}
					{empty}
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
						<ListRow
							href={openPath(r.id)}
							onclick={selection.linkClick(r.id)}
							current={r.id === id}
						>
							{#snippet title()}{r.title}{/snippet}
							{#snippet sub()}{r.sub}{/snippet}
							{#snippet meta()}{r.meta}{/snippet}
							{#snippet amount()}<Badge variant={r.stateVariant} size="sm">{r.stateLabel}</Badge
								>{/snippet}
						</ListRow>
					{/snippet}
				</ListPane>
			{:else}
				<ListPane
					list={orderRequests}
					app="settings"
					{title}
					noun="requests"
					testId="approvals-list"
					rowKey={(r) => r.id}
					{empty}
				>
					{#snippet row(request)}
						{@const r = approvalRow(request)}
						<ListRow
							href={openPath(r.id)}
							onclick={selection.linkClick(r.id)}
							current={r.id === id}
						>
							{#snippet title()}{r.title}{/snippet}
							{#snippet sub()}{r.sub}{/snippet}
							{#snippet meta()}{r.meta}{/snippet}
							{#snippet amount()}<Badge variant={r.stateVariant} size="sm">{r.stateLabel}</Badge
								>{/snippet}
						</ListRow>
					{/snippet}
				</ListPane>
			{/if}
		{/snippet}

		{#snippet detail()}
			{#if id && isPermissions}
				{#key id}<PermissionRequestDetail {id} />{/key}
			{:else if id}
				{#key id}<ApprovalDetail {id} />{/key}
			{:else}
				<EmptyState
					icon={Inbox}
					title="Pick a request"
					description="Its reason, value and decision open here."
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
			`${resolve(route, { box: 'mine', kind: 'permissions', id: requestId })}` as ResolvedPathname
		)}
/>
