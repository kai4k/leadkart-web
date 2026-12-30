<script lang="ts">
	/**
	 * LeadKart staff's queue of email-change requests (ADR 0078), a view of the People app at
	 * `/operator/email-change-requests/{id?}` (Go's notification links land here). Staff may decide any pending request:
	 * the queue lists them all and narrows to the ones only staff may decide (a company owner's, a super-admin member's)
	 * or to the rest. The open request is the route's `[[id]]` (a request is a business record, never a person id), so a
	 * link and Back work. The pane is fed from the queue; a request it has not loaded (a new one sits on the last page)
	 * is read by id, and once decided the pane shows the answer.
	 *
	 * The email-change pieces it shows (the row and the pane, `email-change-requests/staff-email-change-exports.ts`) are handed in by its
	 * page, as the Team pages hand in the leaver panels: the email-change barrel carries the company side (the members'
	 * and their admins' reads and decisions, the Approvals app's), which staff's queue never loads.
	 */
	import type { Snippet } from 'svelte';
	import type { StatusRow } from '#lib/components/data/status-row.ts';
	import { resolve } from '$app/paths';
	import { ListPane, ListToolbar, StatusChips, StatusListRow } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { detailSkeleton } from '#lib/components/layout/DetailPane.svelte';
	import { NotFoundError, ValidationError } from '#lib/api/api-errors.ts';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { Inbox } from '#lib/icons/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import type {
		EmailChangeApprover,
		EmailChangeRequest
	} from '#lib/features/email-change-requests/schemas.ts';
	import type { EmailChangeDecisions } from '#lib/features/email-change-requests/types.ts';
	import {
		approveStaffEmailChangeMutation,
		denyStaffEmailChangeMutation,
		staffEmailChangeList,
		staffEmailChangeQuery
	} from '../queries';
	import { session } from '#lib/features/auth/index.ts';
	import { appViews } from '#lib/config/nav.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';

	type Props = {
		id?: string;
		/** a request as its list row (`emailChangeRow`) */
		row: (request: EmailChangeRequest) => StatusRow;
		/** the open request in the email-change pane, deciding through staff's routes (`EmailChangePane` with `staff`) */
		pane: Snippet<
			[{ request: EmailChangeRequest; decisions: EmailChangeDecisions; onGone: () => void }]
		>;
	};
	let { id, row: toRow, pane: emailChangePane }: Props = $props();

	const route = '/(app)/operator/email-change-requests/[[id=uuid]]' as const;
	const listPath = resolve(route, {});
	const selection = createPaneSelection('email-change', {
		id: () => id,
		path: (requestId) => (requestId ? resolve(route, { id: requestId }) : listPath)
	});

	const views = $derived(appViews('people', session.capabilities));
	let approver = $state<EmailChangeApprover | null>(null);
	const requests = staffEmailChangeList(
		() => true,
		() => approver ?? undefined
	);
	const approve = approveStaffEmailChangeMutation();
	const deny = denyStaffEmailChangeMutation();
	// the request just decided: the queue drops it, the pane keeps showing how it ended
	let decided = $state<EmailChangeRequest | null>(null);
	const inQueue = $derived(id === undefined ? null : requests.items.find((r) => r.id === id));
	// a request asked for by link may sit past the queue's first page (the queue is oldest first, a new request is on
	// its last): Go reads it by id, in any state, once the queue has answered without it
	const byId = staffEmailChangeQuery(
		() => id ?? '',
		() => requests.state !== 'pending' && !inQueue && decided?.id !== id
	);
	const open = $derived(
		id === undefined ? null : decided?.id === id ? decided : (inQueue ?? byId.data ?? null)
	);
	// 404 (unknown) and 400 (not an id) both say it is not waiting
	const gone = $derived(
		byId.error instanceof NotFoundError ||
			(byId.error instanceof ValidationError && byId.error.status === 400)
	);
</script>

{#snippet pane(request: EmailChangeRequest)}
	{#key request.id}
		{@render emailChangePane({
			request,
			onGone: selection.close,
			decisions: {
				approve,
				deny,
				onDecided: (answer) => {
					decided = answer;
					// a 204: the caller can no longer read it, nothing left to show
					if (!answer) selection.close();
				}
			}
		})}
	{/key}
{/snippet}

<PageHeader title="People" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Request">
		{#snippet nav()}<SectionNav items={views} label="People views" />{/snippet}

		{#snippet list()}
			<ListPane
				list={requests}
				app="people"
				title="Email changes"
				noun="email change requests"
				testId="staff-email-changes-list"
				rowKey={(r) => r.id}
				empty={{ title: 'No email changes', description: 'No email change is waiting.' }}
			>
				{#snippet toolbar()}
					<ListToolbar>
						{#snippet status()}
							<StatusChips
								label="Who decides"
								allLabel="All"
								options={[
									{ value: 'platform', label: 'Staff only' },
									{ value: 'company', label: 'Company' }
								]}
								value={approver}
								onChange={(next) =>
									(approver = next === 'platform' || next === 'company' ? next : null)}
							/>
						{/snippet}
					</ListToolbar>
				{/snippet}
				{#snippet row(request)}
					<StatusListRow
						row={toRow(request)}
						href={resolve(route, { id: request.id })}
						onclick={selection.linkClick(request.id)}
						current={request.id === id}
					/>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if open}
				{@render pane(open)}
			{:else if gone}
				<EmptyState
					icon={Inbox}
					title="Not waiting any more"
					description="LeadKart has no such request on record."
				/>
			{:else if id && requests.state === 'pending'}
				<EmptyState
					icon={Inbox}
					title="Looking for the request"
					description="It opens here when the queue has loaded."
				/>
			{:else if id}
				<QueryState query={byId} noun="email change request" skeleton={detailSkeleton}>
					{#snippet children(found)}{@render pane(found)}{/snippet}
				</QueryState>
			{:else}
				<EmptyState
					icon={Inbox}
					title="Pick a request"
					description="The address asked for and why open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>
