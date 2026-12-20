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
	import type { Component } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import {
		ListPane,
		ListToolbar,
		StatusListRow,
		type StatusRow
	} from '#lib/components/data/index.ts';
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Icon, Inbox, Plus } from '#lib/icons/index.ts';
	import {
		createDialogState,
		createPaneSelection,
		listQuery,
		type InfiniteList,
		type ListState
	} from '#lib/hooks/index.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import {
		attributionName,
		createMemberPermissions,
		memberNamesQuery
	} from '#lib/features/users/index.ts';
	import { permissionDescription } from '#lib/features/roles/index.ts';
	import {
		CreatePermissionRequestSheet,
		PermissionRequestDetail,
		permissionRequestDetailQuery,
		permissionRequestFields,
		permissionRequestListParams,
		permissionRequestRow,
		permissionRequestsList,
		type PermissionRequestDto,
		type PermissionRequestPageFilters,
		type PermissionRequestUrlFilters
	} from '#lib/features/permission-requests/index.ts';
	import {
		EMAIL_CHANGE_BOXES,
		EmailChangeDetail,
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
		type ApprovalsBox
	} from '../view-models';
	import ApprovalDetail from './ApprovalDetail.svelte';

	type Props = {
		box: ApprovalsBox;
		kind: ApprovalKindPath;
		id?: string;
		/** the permission queue's filters and order, owned by the page (its snapshot) */
		requestList: ListState<PermissionRequestUrlFilters, PermissionRequestPageFilters>;
		/** the requester filter's field, handed in by the route (`features/users`) */
		memberField: Component<MemberFieldProps>;
	};
	let { box, kind, id, requestList, memberField }: Props = $props();

	const route = '/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]' as const;
	const isPermissions = $derived(kind === 'permissions');
	const isEmailChanges = $derived(kind === 'email-changes');

	// ── permission requests (Identity) ──
	const requests = permissionRequestsList(
		() =>
			permissionRequestListParams(
				box,
				requestList.filters.filters,
				requestList.page?.values,
				requestList.sort.value
			),
		() => isPermissions
	);
	const filterable = $derived(isPermissions && box === 'queue');
	const filtered = $derived(
		filterable && (requestList.filters.hasActive || requestList.page?.hasActive === true)
	);
	let filtersOpen = $state(false);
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
					row: (r: Request): StatusRow => {
						const req = r as EmailChangeRequest;
						return emailChangeRow(req, requesterOf(req.requester_membership_id));
					}
				}
			: isPermissions
				? {
						list: requests as InfiniteList<Request>,
						noun: 'permission requests',
						testId: 'permission-requests-list',
						row: (r: Request): StatusRow => {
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
						row: (r: Request): StatusRow => approvalRow(r as Approval)
					}
	);

	// a "to decide" box shows only to a caller who may decide its kind (Go's approving permission)
	const DECIDES: Record<'discounts' | 'write-offs', string> = {
		discounts: P.ordersDiscountsApprove,
		'write-offs': P.ordersWriteOffsApprove
	};
	// Go's gate for acting on a member's sign-in is the Administrator tier holding `identity.users.update` (never in an
	// impersonation): a lower tier's box would stay empty forever. Rank and company stay Go's answer, per request.
	const may = createMemberPermissions();
	const mayDecide = (k: ApprovalKindPath): boolean =>
		k === 'permissions' ||
		(k === 'email-changes' ? may.recoverAccounts : session.canAny(DECIDES[k]));
	const sections = $derived(
		approvalSections(mayDecide).map((s) => ({
			href: resolve(route, { box: s.box, kind: s.kind }),
			label: s.label
		}))
	);

	// the list's filters and order stay in the address while a request is open
	const listPath = $derived(`${resolve(route, { box, kind })}${listQuery()}` as ResolvedPathname);
	const openPath = (requestId: string) =>
		`${resolve(route, { box, kind, id: requestId })}${listQuery()}` as ResolvedPathname;
	// the open request is the route's id; opening and closing it are history entries (Back closes it)
	const selection = createPaneSelection('approval', {
		id: () => id,
		path: (requestId) => (requestId ? openPath(requestId) : listPath)
	});
	const title = $derived(APPROVAL_KINDS[kind].boxLabel[box]);
	const empty = $derived(
		filtered
			? {
					title: 'No request matches',
					description: 'Change or clear the filters.',
					clear: () => requestList.clear()
				}
			: box === 'queue'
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
				toolbar={filterable ? queueToolbar : undefined}
			>
				{#snippet row(request)}
					{@const r = pane.row(request)}
					<StatusListRow
						row={r}
						href={openPath(r.id)}
						onclick={selection.linkClick(r.id)}
						current={r.id === id}
					/>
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

{#snippet queueToolbar()}
	<ListToolbar
		fields={permissionRequestFields(memberField)}
		urlFilters={requestList.filters}
		pageFilters={requestList.page}
		sort={requestList.sort}
		bind:filtersOpen
	/>
{/snippet}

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
