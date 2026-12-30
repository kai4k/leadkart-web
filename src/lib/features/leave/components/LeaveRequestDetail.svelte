<script lang="ts">
	/**
	 * One leave request with the member's balance and who else is away. A manager other than the requester approves or
	 * rejects it; the requester withdraws it, and an approver cancels approved leave with a reason.
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import {
		approveLeaveMutation,
		cancelLeaveMutation,
		rejectLeaveMutation,
		requestQuery
	} from '../queries';
	import type { LeaveType } from '../schemas';
	import { cancellable, days, dayLabel, leaveState, period, typeName } from '../view-models';

	let { id, types }: { id: string; types: readonly LeaveType[] } = $props();

	const detail = requestQuery(() => id);
	const approve = approveLeaveMutation();
	const reject = rejectLeaveMutation();
	const cancel = cancelLeaveMutation();
	let asking = $state<'reject' | 'cancel' | null>(null);

	const refused = {
		failed: 'That could not be saved. Try again.',
		forbidden: 'You cannot decide this request.',
		notFound: 'This request is no longer available to you.',
		conflict: 'This request has changed, or the balance no longer covers it. Check it again.'
	};

	const failure = $derived.by(() => {
		const err = approve.error ?? cancel.error;
		if (!err) return null;
		return describeError(err, {
			fallback: refused.failed,
			status: { 403: refused.forbidden, 404: refused.notFound, 409: refused.conflict }
		});
	});
</script>

<QueryState query={detail} noun="request" notFound={refused.notFound}>
	{#snippet children(r)}
		{@const state = leaveState(r.state)}
		{@const me = session.principal?.membershipId}
		{@const approves = session.canAny(P.peopleLeaveApprove, P.peopleLeaveApproveAll)}
		{@const decidable = r.state === 'pending' && r.membership_id !== me && approves}
		{@const cancels = cancellable(r, me, approves, new Date())}
		<DetailPane testId="leave-detail" footer={decidable || cancels ? actions : undefined}>
			{#snippet title()}{r.member_name}{/snippet}
			{#snippet meta()}<p>
					{typeName(types, r.leave_type_id)} · asked {formatDateTime(r.applied_at)}
				</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			{#if failure}
				<Alert variant="tray" tone="danger">{failure}</Alert>
			{/if}
			<DescriptionList
				items={[
					{ label: 'When', value: period(r), span: 2 as const },
					{ label: 'Uses', value: dayLabel(r.half_days) },
					{
						label: 'Balance left',
						value: types.find((t) => t.id === r.leave_type_id)?.unlimited
							? 'No limit'
							: `${days(r.balance.available_half_days)} (with ${days(r.balance.pending_half_days)} waiting)`
					},
					{ label: 'Why', value: r.reason, span: 2 as const, multiline: true },
					{
						label: 'Reason for rejection',
						value: r.decision_reason,
						span: 2 as const,
						multiline: true
					},
					{
						label: 'Reason for cancelling',
						value: r.cancel_reason,
						span: 2 as const,
						multiline: true
					},
					{
						label: 'Also away then',
						value: r.overlapping.map((o) => `${o.member_name}: ${period(o)}`).join('\n'),
						span: 2 as const,
						multiline: true
					}
				].filter((f) => f.value)}
			/>
		</DetailPane>

		{#snippet actions()}
			{#if cancels}
				<Button
					variant="ghost"
					loading={cancel.isPending}
					onclick={() => {
						if (r.state === 'pending') cancel.mutate({ id: r.id, reason: '' });
						else asking = 'cancel';
					}}
				>
					{r.state === 'pending' ? 'Withdraw' : 'Cancel leave'}
				</Button>
			{/if}
			{#if decidable}
				<span class="flex gap-2">
					<Button variant="secondary" onclick={() => (asking = 'reject')}>Reject</Button>
					<Button loading={approve.isPending} onclick={() => approve.mutate({ id: r.id })}>
						Approve
					</Button>
				</span>
			{/if}
		{/snippet}

		<ReasonConfirmDialog
			bind:open={() => asking === 'reject', (o) => (asking = o ? 'reject' : null)}
			onOpenChange={(o) => (asking = o ? 'reject' : null)}
			title="Reject this leave"
			description="The requester sees your reason."
			confirmLabel="Reject"
			variant="danger"
			reasonLabel="Why is it rejected?"
			messages={refused}
			onConfirm={async (reason) => {
				await reject.mutateAsync({ id: r.id, reason });
			}}
		/>
		<ReasonConfirmDialog
			bind:open={() => asking === 'cancel', (o) => (asking = o ? 'cancel' : null)}
			onOpenChange={(o) => (asking = o ? 'cancel' : null)}
			title="Cancel this leave?"
			description="The days go back to the balance."
			confirmLabel="Cancel leave"
			variant="danger"
			askReason={cancels === 'other'}
			messages={refused}
			onConfirm={async (reason) => {
				await cancel.mutateAsync({ id: r.id, reason: reason ?? '' });
			}}
		/>
	{/snippet}
</QueryState>
