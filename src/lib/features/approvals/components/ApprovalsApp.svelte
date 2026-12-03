<script lang="ts">
	/**
	 * The Approvals app: one inbox for every decision that goes up the reporting chain. An AppFrame of section nav
	 * (Permissions, Discounts, Write-offs, Email changes; to decide and mine), the keyset list of the open box and the
	 * request beside it. The route is `/approvals/{box}/{kind}/{id?}`. Discount and write-off requests are Orders'
	 * (this feature); permission requests and email changes (a member's request for a different sign-in email, ADR
	 * 0078) are Identity's (`features/permission-requests`, `features/email-change-requests`). Go sends a request only to its requester or
	 * to someone who may decide it, so a request outside the caller's reach is the not-found state; what may be decided
	 * is Go's answer. One list pane serves every kind: each kind brings its list and its row view-model.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import { ListPane, ListRow } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Badge, Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Icon, Inbox, Plus } from '#lib/icons/index.ts';
	import { createDialogState, createPaneSelection, type InfiniteList } from '#lib/hooks/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { permissionDescription } from '#lib/features/roles/index.ts';
	import {
		CreatePermissionRequestSheet,
		PERMISSION_REQUEST_BOXES,
		PermissionRequestDetail,
		permissionRequestDetailQuery,
		permissionRequestRow,
		permissionRequestsList,
		type PermissionRequestDto
	} from '#lib/features/permission-requests/index.ts';
	import {
		EMAIL_CHANGE_BOXES,
		EmailChangeDetail,
		EmailChangeRow,
		emailChangeList,
		emailChangeRow,
		type EmailChangeRequest
	} from '#lib/features/email-change-requests/index.ts';
	import { approvalsList } from '../queries';
	import { ORDER_APPROVAL_KINDS, type Approval } from '../schemas';
	import {
		APPROVAL_KINDS,
		approvalRow,
		approvalSections,
		type ApprovalKindPath,
		type ApprovalRowVm,
		type ApprovalsBox
	} from '../view-models';
	import ApprovalDetail from './ApprovalDetail.svelte';

	let { box, kind, id }: { box: ApprovalsBox; kind: ApprovalKindPath; id?: string } = $props();

	const route = '/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]' as const;
	const isPermissions = $derived(kind === 'permissions');
	const isEmailChanges = $derived(kind === 'email-changes');

	// ── permission requests (Identity) ──
	const requests = permissionRequestsList(
		() => PERMISSION_REQUEST_BOXES[box].role,
		() => isPermissions
	);
	// ── email-change requests (Identity) ──
	const emailChanges = emailChangeList(
		() => EMAIL_CHANGE_BOXES[box].role,
		() => isEmailChanges
	);
	// who asked, for the approver's box: one names read for the page (a member who left still resolves)
	const names = memberNamesQuery(
		() =>
			box !== 'queue'
				? []
				: isPermissions
					? requests.items.map((r) => r.requester_membership_id)
					: isEmailChanges
						? emailChanges.items.map((r) => r.requester_membership_id)
						: [],
		() => (isPermissions || isEmailChanges) && box === 'queue'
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
	const orderKind = $derived(
		kind === 'discounts' || kind === 'write-offs' ? ORDER_APPROVAL_KINDS[kind] : 'discount'
	);
	const orderRequests = approvalsList(
		() => (box === 'queue' ? 'to_decide' : 'mine'),
		() => orderKind,
		() => !isPermissions && !isEmailChanges
	);

	// ── one list pane, whatever the kind ──
	type Request = PermissionRequestDto | Approval | EmailChangeRequest;
	const pane = $derived(
		isEmailChanges
			? {
					list: emailChanges as InfiniteList<Request>,
					noun: 'email change requests',
					testId: 'email-changes-list',
					row: (r: Request): ApprovalRowVm => {
						const req = r as EmailChangeRequest;
						return emailChangeRow(req, requesterOf(req.requester_membership_id));
					}
				}
			: isPermissions
				? {
						list: requests as InfiniteList<Request>,
						noun: 'permission requests',
						testId: 'permission-requests-list',
						row: (r: Request): ApprovalRowVm => {
							const req = r as PermissionRequestDto;
							return permissionRequestRow(
								req,
								permissionDescription(req.permission),
								requesterOf(req.requester_membership_id)
							);
						}
					}
				: {
						list: orderRequests as InfiniteList<Request>,
						noun: 'requests',
						testId: 'approvals-list',
						row: (r: Request): ApprovalRowVm => approvalRow(r as Approval)
					}
	);

	// a "to decide" box shows only to a caller who may decide its kind (Go's approving permission)
	const DECIDES: Record<Exclude<ApprovalKindPath, 'permissions'>, string> = {
		discounts: P.ordersDiscountsApprove,
		'write-offs': P.ordersWriteOffsApprove,
		// Go's gate for acting on a member's sign-in (rank and company are its own answer, per request)
		'email-changes': P.identityUsersUpdate
	};
	const sections = $derived(
		approvalSections((k) => k === 'permissions' || session.canAny(DECIDES[k])).map((s) => ({
			href: resolve(route, { box: s.box, kind: s.kind }),
			label: s.label
		}))
	);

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
			<ListPane
				list={pane.list}
				app="settings"
				{title}
				noun={pane.noun}
				testId={pane.testId}
				rowKey={(r) => r.id}
				{empty}
				action={isPermissions && maySubmit ? submitAction : undefined}
			>
				{#snippet row(request)}
					{@const r = pane.row(request)}
					{#if isEmailChanges}
						<EmailChangeRow
							row={r}
							href={openPath(r.id)}
							onclick={selection.linkClick(r.id)}
							current={r.id === id}
						/>
					{:else}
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
					{/if}
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if id && isPermissions}
				{#key id}<PermissionRequestDetail {id} />{/key}
			{:else if id && isEmailChanges}
				{#key id}<EmailChangeDetail {id} onGone={selection.close} />{/key}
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

{#snippet submitAction()}
	<Button size="sm" onclick={() => create.show()}>
		<Icon icon={Plus} size="xs" /> Request permission
	</Button>
{/snippet}

<CreatePermissionRequestSheet
	bind:open={create.open}
	onOpenChange={create.onOpenChange}
	onCreated={(requestId) =>
		// not-a-guard: opens the request that was just made (Go answers its id, 201)
		void goto(
			`${resolve(route, { box: 'mine', kind: 'permissions', id: requestId })}` as ResolvedPathname
		)}
/>
