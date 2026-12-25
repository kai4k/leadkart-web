<script lang="ts">
	import { page } from '$app/state';
	import { LEAVE_PANE } from '../panes';
	/**
	 * Leave requests: one's own, the ones waiting on a manager and every one in reach, each beside its list.
	 * The pane is state, so no id reaches the address.
	 */
	import ListPane from '#lib/components/data/ListPane.svelte';
	import StatusListRow from '#lib/components/data/StatusListRow.svelte';
	import AppFrame from '#lib/components/layout/AppFrame.svelte';
	import PageHeader from '#lib/layouts/PageHeader.svelte';
	import { Select } from '#lib/components/form/index.ts';
	import { Button, EmptyState } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createPaneSelection } from '#lib/hooks/index.ts';
	import { Icon, Inbox, Plus } from '#lib/icons/index.ts';
	import { requestList, typesQuery } from '../queries';
	import type { LeaveBox } from '../schemas';
	import { requestRow } from '../view-models';
	import ApplyLeaveDialog from './ApplyLeaveDialog.svelte';
	import LeaveRequestDetail from './LeaveRequestDetail.svelte';

	const decides = $derived(session.canAny(P.peopleLeaveApprove, P.peopleLeaveApproveAll));
	const reads = $derived(session.canAny(P.peopleLeaveReadTeam, P.peopleLeaveReadAll));
	const boxes = $derived([
		{ value: 'mine', label: 'My leave' },
		...(decides ? [{ value: 'to_decide', label: 'To decide' }] : []),
		...(reads ? [{ value: 'all', label: 'All leave' }] : [])
	]);
	// Home's queue line opens this box
	let box = $state<LeaveBox>(
		page.url.searchParams.get('box') === 'to_decide' ? 'to_decide' : 'mine'
	);
	let applying = $state(false);

	const requests = requestList(() => box);
	const typeList = typesQuery();
	const types = $derived(typeList.data?.items ?? []);
	const selection = createPaneSelection(LEAVE_PANE);
</script>

<PageHeader title="Leave" />

<div data-app-fit>
	<AppFrame bind:detailOpen={selection.detailOpen} detailTitle="Leave">
		{#snippet list()}
			<ListPane
				list={requests}
				app="team"
				title="Leave"
				noun="leave requests"
				testId="leave-requests"
				rowKey={(r) => r.id}
				empty={{ title: 'No leave', description: 'Leave requests show here.' }}
				action={session.can(P.peopleLeaveApply) ? ask : undefined}
				toolbar={boxes.length > 1 ? filter : undefined}
			>
				{#snippet row(r)}
					<StatusListRow
						row={requestRow(r, box, types)}
						onclick={() => selection.open(r.id)}
						current={r.id === selection.id}
					/>
				{/snippet}
			</ListPane>
		{/snippet}

		{#snippet detail()}
			{#if selection.id}
				{#key selection.id}<LeaveRequestDetail id={selection.id} {types} />{/key}
			{:else}
				<EmptyState
					icon={Inbox}
					title="Pick a request"
					description="Its days, balance and decision open here."
				/>
			{/if}
		{/snippet}
	</AppFrame>
</div>

{#snippet filter()}
	<Select
		label="Show"
		srLabel
		bind:value={() => box, (v) => (box = v as LeaveBox)}
		options={boxes}
	/>
{/snippet}

{#snippet ask()}
	<Button size="sm" onclick={() => (applying = true)}>
		<Icon icon={Plus} size="xs" /> Apply
	</Button>
{/snippet}

<ApplyLeaveDialog open={applying} onOpenChange={(o) => (applying = o)} {types} />
