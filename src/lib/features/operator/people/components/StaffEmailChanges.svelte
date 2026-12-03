<script lang="ts">
	/**
	 * LeadKart staff's queue of email-change requests (ADR 0078), a view of the People app at
	 * `/operator/email-change-requests/{id?}` (Go's notification links land here). Staff may decide any pending request:
	 * the queue lists them all and narrows to the ones only staff may decide (a company owner's, a super-admin member's)
	 * or to the rest. The open request is the route's `[[id]]` (a request is a business record, never a person id), so a
	 * link and Back work; there is no read by id for staff, so the pane is fed from the list and, once decided, from the
	 * answer.
	 */
	import { resolve } from '$app/paths';
	import { ListPane, StatusChips, StatusListRow } from '#lib/components/data/index.ts';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import { EmptyState } from '#lib/components/ui/index.ts';
	import { Inbox } from '#lib/icons/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import {
		EmailChangeDetail,
		emailChangeRow,
		type EmailChangeApprover,
		type EmailChangeRequest
	} from '#lib/features/email-change-requests/index.ts';
	import {
		approveStaffEmailChangeMutation,
		denyStaffEmailChangeMutation,
		staffEmailChangeList
	} from '../queries';
	import { session } from '#lib/features/auth/index.ts';
	import { appViews } from '#lib/config/nav.ts';
	import SectionNav from '#lib/layouts/SectionNav.svelte';

	let { id }: { id?: string } = $props();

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
	const open = $derived(
		id === undefined
			? null
			: decided?.id === id
				? decided
				: (requests.items.find((r) => r.id === id) ?? null)
	);
	// a request asked for by link may sit past the first page, or be decided already
	const looking = $derived(requests.state === 'pending' || requests.hasNextPage);
</script>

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
				empty={{ title: 'Inbox zero', description: 'No email change is waiting.' }}
			>
				{#snippet toolbar()}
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
				{#snippet row(request)}
					<StatusListRow
						row={emailChangeRow(request)}
						href={resolve(route, { id: request.id })}
						onclick={selection.linkClick(request.id)}
						current={request.id === id}
					/>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if open}
				{#key open.id}
					<EmailChangeDetail
						request={open}
						onGone={selection.close}
						staffDecisions={{
							approve,
							deny,
							onDecided: (answer) => {
								decided = answer;
								// a 204: the caller can no longer read it, nothing left to show
								if (!answer) selection.close();
							}
						}}
					/>
				{/key}
			{:else if id}
				<EmptyState
					icon={Inbox}
					title={looking ? 'Looking for the request' : 'Not waiting any more'}
					description={looking
						? 'It opens here when the queue has loaded it.'
						: 'It was decided or withdrawn, so it has left the queue.'}
				/>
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
