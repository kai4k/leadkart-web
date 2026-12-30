<script lang="ts">
	/**
	 * The Approvals app: one inbox for every decision that goes up the reporting chain. An AppFrame of section nav
	 * (Permissions, Discounts, Write-offs, Email changes, Stock changes; to decide and mine), the keyset list of the open box and the
	 * request beside it. The route is `/approvals/{box}/{kind}/{id?}`. Discount and write-off requests are Orders'
	 * (this feature); permission requests and email changes (a member's request for a different sign-in email, ADR
	 * 0078) are Identity's (`features/permission-requests`, `features/email-change-requests`), stock
	 * write-off and adjustment requests Inventory's (`features/stock-changes`). Go sends a request only to its requester or
	 * to someone who may decide it, so a request outside the caller's reach is the not-found state; what may be decided
	 * is Go's answer. One list pane serves every kind: each kind brings its list and its row view-model. The Orders lists
	 * and the permission queue sort and filter as Go offers them (oldest first), with saved views; the queue of discounts
	 * or write-offs also approves in bulk.
	 */
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import type { Component } from 'svelte';
	import { toast } from 'svelte-sonner';
	import {
		ListPane,
		ListToolbar,
		StatusListRow,
		type StatusRow
	} from '#lib/components/data/index.ts';
	import type { MemberFieldProps } from '#lib/components/data/FilterBar.svelte';
	import {
		requesterField,
		requestListParams,
		type RequestPageFilters,
		type RequestUrlFilters
	} from '#lib/components/data/request-list-config.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { Button, EmptyState } from '#lib/components/ui/index.ts';
	import { Icon, Inbox, Plus } from '#lib/icons/index.ts';
	import {
		createDialogState,
		createListState,
		createPaneSelection,
		listQuery,
		type InfiniteList,
		type ListState
	} from '#lib/hooks/index.ts';
	import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';
	import { keepSkipped, selectionLimitError } from '#lib/utils/bulk-change-toast.ts';
	import { ACTION, P, session } from '#lib/features/auth/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import SectionNav from '#lib/layouts/SectionNav.svelte';
	import {
		attributionName,
		createMemberPermissions,
		memberNamesQuery,
		nameMemberFilters
	} from '#lib/features/users/index.ts';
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
		emailChangeList,
		emailChangeRow,
		type EmailChangeRequest
	} from '#lib/features/email-change-requests/index.ts';
	import {
		STOCK_CHANGE_BOXES,
		StockChangeDetail,
		stockChangeList,
		stockChangeRow,
		type StockChange
	} from '#lib/features/stock-changes/index.ts';
	import { SavedViewsMenu } from '#lib/features/saved-views/index.ts';
	import { BULK_APPROVE_LIMIT, bulkApproveActions } from '../bulk-actions';
	import { APPROVALS_MINE_LIST, APPROVALS_QUEUE_LIST } from '../list-config';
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
	import BulkApprove from './BulkApprove.svelte';

	type Props = {
		box: ApprovalsBox;
		kind: ApprovalKindPath;
		id?: string;
		/** the permission queue's filters and order, owned by the page (its snapshot) */
		requestList: ListState<RequestUrlFilters, RequestPageFilters>;
		/** the users feature's member picker, for the queue's requester filter */
		memberField: Component<MemberFieldProps>;
	};
	let { box, kind, id, requestList, memberField }: Props = $props();

	const route = '/(app)/approvals/[box=requestbox]/[kind=approvalkind]/[[id=uuid]]' as const;
	const isPermissions = $derived(kind === 'permissions');
	const isEmailChanges = $derived(kind === 'email-changes');
	const isStockChanges = $derived(kind === 'stock-changes');

	// ── sort, filters and saved views: one state per box that takes them ──
	type RequestList = ListState<RequestUrlFilters, RequestPageFilters>;
	const queueList = createListState(APPROVALS_QUEUE_LIST);
	const mineList = createListState(APPROVALS_MINE_LIST);
	// the list on screen; email changes, stock changes and one's own permission history take no sort or filter (Go)
	const active: RequestList | undefined = $derived(
		isEmailChanges || isStockChanges
			? undefined
			: isPermissions
				? box === 'queue'
					? requestList
					: undefined
				: box === 'queue'
					? queueList
					: mineList
	);
	const paramsOf = (l: RequestList) =>
		requestListParams(l.filters.filters, l.page?.values.requester, l.sort.value);

	// ── permission requests (Identity) ──
	const requests = permissionRequestsList(
		() => PERMISSION_REQUEST_BOXES[box].role,
		() => isPermissions,
		() => (box === 'queue' ? paramsOf(requestList) : {})
	);
	// ── email-change requests (Identity) ──
	const emailChanges = emailChangeList(
		() => EMAIL_CHANGE_BOXES[box].role,
		() => isEmailChanges
	);
	// ── stock write-off and adjustment requests (Inventory) ──
	const stockChanges = stockChangeList(
		() => STOCK_CHANGE_BOXES[box],
		() => isStockChanges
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
	const maySubmit = $derived(
		session.canAny(...ACTION.requestSubmit) &&
			offers(session.capabilities, 'POST /v1/permission-requests')
	);

	// ── discount and write-off requests (Orders) ──
	const orderKind = $derived(
		kind === 'discounts' || kind === 'write-offs' ? ORDER_APPROVAL_KINDS[kind] : 'discount'
	);
	const orderRequests = approvalsList(
		() => (box === 'queue' ? 'to_decide' : 'mine'),
		() => orderKind,
		() => !isPermissions && !isEmailChanges && !isStockChanges,
		() => paramsOf(box === 'queue' ? queueList : mineList)
	);
	queueList.readBack(() => (active === queueList ? orderRequests : undefined));
	mineList.readBack(() => (active === mineList ? orderRequests : undefined));
	// svelte-ignore state_referenced_locally (the page makes one list state for its life)
	requestList.readBack(() => (active === requestList ? requests : undefined));

	// a requester is picked among the members Go lets this person assign to, so the field needs that right
	const requesterOffered = $derived(session.canAny(...ACTION.leadAssign));
	nameMemberFilters(() => (requesterOffered ? queueList.page : undefined));
	nameMemberFilters(() => (requesterOffered ? requestList.page : undefined));
	const fields = $derived(
		active?.page && requesterOffered
			? [...active.config.fields, requesterField(memberField)]
			: (active?.config.fields ?? [])
	);
	let filtersOpen = $state(false);

	// ── one list pane, whatever the kind ──
	type Request = PermissionRequestDto | Approval | EmailChangeRequest | StockChange;
	const pane = $derived(
		isStockChanges
			? {
					list: stockChanges as InfiniteList<Request>,
					noun: 'stock change requests',
					testId: 'stock-changes-list',
					row: (r: Request): StatusRow => stockChangeRow(r as StockChange, box)
				}
			: isEmailChanges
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
	const DECIDES: Record<'discounts' | 'write-offs' | 'stock-changes', string> = {
		discounts: P.ordersDiscountsApprove,
		'write-offs': P.ordersWriteOffsApprove,
		'stock-changes': P.inventoryStockApprove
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
	const filtered = $derived(
		(active?.filters.hasActive ?? false) || (active?.page?.hasActive ?? false)
	);

	// ── bulk approve: the ticked rows (cleared when the box, kind or filters change) ──
	const picked = createBulkSelection<{ id: string }>(
		() => `${box}|${kind}|${active?.scopeKey ?? ''}`,
		() => orderRequests.items
	);
	// the requests under confirmation, taken as it opens so a refetch cannot change them under the reader
	let approving = $state.raw<Approval[]>([]);
	const openBulk = () => {
		const refused = selectionLimitError(picked.count, BULK_APPROVE_LIMIT);
		if (refused) return void toast.error(refused);
		approving = orderRequests.items.filter((r) => picked.selected.has(r.id));
	};
	const bulkActions = $derived(
		mayDecide(kind) && offers(session.capabilities, 'POST /v1/orders/approvals/bulk-approve')
			? bulkApproveActions({ box, kind }, openBulk)
			: []
	);

	const unfiltered = $derived(
		box === 'queue'
			? { title: 'Nothing to decide', description: 'Nothing is waiting on your decision.' }
			: {
					title: 'No requests yet',
					description: APPROVAL_KINDS[kind].emptyMine
				}
	);
	const empty = $derived(
		filtered
			? {
					title: 'No requests match',
					description: 'Change or clear the filters.',
					clear: () => active?.clear()
				}
			: unfiltered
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
				toolbar={active ? toolbar : undefined}
				selection={bulkActions.length > 0 ? picked : undefined}
				{bulkActions}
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
			{:else if id && isStockChanges}
				{#key id}<StockChangeDetail {id} />{/key}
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

{#snippet views()}
	{#if active}<SavedViewsMenu list={active} />{/if}
{/snippet}

{#snippet toolbar()}
	{#if active}
		{#key active}
			<ListToolbar
				{views}
				{fields}
				urlFilters={active.filters}
				pageFilters={active.page}
				sort={active.sort}
				bind:filtersOpen
			/>
		{/key}
	{/if}
{/snippet}

{#if bulkActions.length > 0}
	<BulkApprove
		requests={approving}
		onClose={() => (approving = [])}
		onApproved={(result) => keepSkipped(picked, result.skipped, (s) => s.approval_id)}
	/>
{/if}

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
