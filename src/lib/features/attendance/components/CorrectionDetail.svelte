<script lang="ts">
	/**
	 * One attendance correction. Its requester may withdraw it; a manager other than the person whose day it is
	 * approves (the day changes then) or rejects it. Go decides who may.
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDate, formatDateTime } from '#lib/utils/format.ts';
	import {
		approveCorrectionMutation,
		cancelCorrectionMutation,
		correctionQuery,
		rejectCorrectionMutation
	} from '../queries';
	import { correctionState } from '../view-models';

	let { id }: { id: string } = $props();

	const detail = correctionQuery(() => id);
	const approve = approveCorrectionMutation();
	const reject = rejectCorrectionMutation();
	const cancel = cancelCorrectionMutation();
	let rejecting = $state(false);

	const refused = {
		failed: 'The request could not be rejected. Try again.',
		forbidden: 'You cannot decide this request.',
		notFound: 'This request is no longer available to you.',
		conflict: 'This request has just been decided. Reload it.'
	};

	const failure = $derived.by(() => {
		const err = approve.error ?? cancel.error;
		if (!err) return null;
		return describeError(err, {
			fallback: 'The decision could not be saved. Try again.',
			status: { 403: refused.forbidden, 404: refused.notFound, 409: refused.conflict }
		});
	});
</script>

<QueryState query={detail} noun="request" notFound={refused.notFound}>
	{#snippet children(c)}
		{@const state = correctionState(c.state)}
		{@const me = session.principal?.membershipId}
		{@const withdrawable = c.state === 'pending' && c.requested_by === me}
		{@const decidable =
			c.state === 'pending' &&
			c.membership_id !== me &&
			session.canAny(P.peopleAttendanceManage, P.peopleAttendanceManageAll)}
		<DetailPane testId="correction-detail" footer={withdrawable || decidable ? actions : undefined}>
			{#snippet title()}{c.member_name}{/snippet}
			{#snippet meta()}<p>
					{formatDate(c.business_date)} · asked {formatDateTime(c.requested_at)}
				</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			{#if failure}
				<Alert variant="tray" tone="danger">{failure}</Alert>
			{/if}
			<DescriptionList
				items={[
					{ label: 'Started at', value: c.started_at && formatDateTime(c.started_at) },
					{ label: 'Ended at', value: c.ended_at && formatDateTime(c.ended_at) },
					{ label: 'Why', value: c.reason, span: 2 as const, multiline: true },
					{
						label: 'Reason for rejection',
						value: c.decision_reason,
						span: 2 as const,
						multiline: true
					}
				].filter((f) => f.value)}
			/>
		</DetailPane>

		{#snippet actions()}
			{#if withdrawable}
				<Button
					variant="ghost"
					loading={cancel.isPending}
					onclick={() => cancel.mutate({ id: c.id })}
				>
					Withdraw
				</Button>
			{/if}
			{#if decidable}
				<span class="flex gap-2">
					<Button variant="secondary" onclick={() => (rejecting = true)}>Reject</Button>
					<Button loading={approve.isPending} onclick={() => approve.mutate({ id: c.id })}>
						Approve
					</Button>
				</span>
			{/if}
		{/snippet}

		<ReasonConfirmDialog
			bind:open={rejecting}
			onOpenChange={(o) => (rejecting = o)}
			title="Reject this correction"
			description="The requester sees your reason."
			confirmLabel="Reject"
			variant="danger"
			reasonLabel="Why is it rejected?"
			messages={refused}
			onConfirm={async (reason) => {
				await reject.mutateAsync({ id: c.id, reason });
			}}
		/>
	{/snippet}
</QueryState>
