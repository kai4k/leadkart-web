<script lang="ts">
	/**
	 * One stock write-off or adjustment request, in the detail pane. Its requester may withdraw it; anyone else
	 * holding `inventory.stock.approve` approves (the stock moves then) or rejects it. Go decides who may.
	 */
	import { createCommandSubmit, createRowSubmit } from '#lib/api/command-submit.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import ConfirmButton from '#lib/components/feedback/ConfirmButton.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { movementLabel, reverseMovementMutation } from '#lib/features/inventory/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatCount, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import {
		approveStockChangeMutation,
		cancelStockChangeMutation,
		rejectStockChangeMutation,
		stockChangeDetailQuery
	} from '../queries';
	import {
		stockChangeDecisionLine,
		stockChangeKind,
		stockChangePacks,
		stockChangeState
	} from '../view-models';

	let { id }: { id: string } = $props();

	const detail = stockChangeDetailQuery(() => id);
	const approve = approveStockChangeMutation();
	const submitApprove = createRowSubmit(approve, () => detail.data);
	const reject = rejectStockChangeMutation();
	const cancel = cancelStockChangeMutation();
	let rejecting = $state(false);
	const reversal = reverseMovementMutation();
	let reversing = $state(false);
	const submitReversal = createCommandSubmit(reversal, () => reversing);

	const refused = {
		failed: 'The request could not be rejected. Try again.',
		forbidden: 'You cannot decide this request.',
		notFound: 'This request is no longer available to you.',
		conflict: 'This request has just been decided. Reload it.'
	};

	// Approve and Withdraw fail inline: Go's code says why (not enough stock now, your own request), else the status line.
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
		{@const state = stockChangeState(c.state)}
		{@const decided = stockChangeDecisionLine(c)}
		{@const withdrawable = c.state === 'pending' && c.requested_by_me}
		{@const decidable =
			c.state === 'pending' && !c.requested_by_me && session.canAny(P.inventoryStockApprove)}
		{@const reversible =
			c.reversible && Boolean(c.movement_id) && session.canAny(P.inventoryStockManage)}
		{@const undone = c.reverses_movement}
		<DetailPane
			testId="stock-change-detail"
			footer={withdrawable || decidable || reversible ? actions : undefined}
		>
			{#snippet title()}{stockChangeKind(c)} · {c.product.name}{/snippet}
			{#snippet meta()}<p>
					{c.requested_by_name || 'Someone'} · {formatDateTime(c.requested_at)}
				</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			{#if failure}
				<Alert variant="tray" tone="danger" data-testid="stock-change-error">{failure}</Alert>
			{/if}
			<DescriptionList
				items={[
					{ label: 'Batch', value: c.batch.number },
					{ label: 'Move to batch', value: c.target_batch?.number },
					{ label: 'Packs', value: stockChangePacks(c) },
					{
						label: 'Reverses',
						value:
							undone &&
							`${movementLabel(undone.type)}, ${formatCount(Math.abs(undone.quantity))} packs, ${formatDateTime(undone.occurred_at)}`
					},
					{
						label: 'Value at cost',
						value: c.value_at_cost_paise === undefined ? null : formatMoney(c.value_at_cost_paise)
					},
					{ label: 'Why', value: c.reason, span: 2 as const, multiline: true }
				].filter((f) => f.value)}
			/>
			{#if decided}
				<Alert variant="tray" tone={c.state === 'rejected' ? 'danger' : 'neutral'}>{decided}</Alert>
			{/if}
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
			{#if reversible}
				<Button variant="secondary" onclick={() => (reversing = true)}>Reverse</Button>
			{/if}
			{#if decidable}
				<span class="flex gap-2">
					<Button variant="secondary" onclick={() => (rejecting = true)}>Reject</Button>
					<ConfirmButton
						label="Approve"
						description="The stock change is posted. A mistake is taken back by reversing it."
						loading={approve.isPending}
						onConfirm={() => void submitApprove({ id: c.id }).catch(() => {})}
					/>
				</span>
			{/if}
		{/snippet}

		<ReasonConfirmDialog
			bind:open={reversing}
			onOpenChange={(o) => (reversing = o)}
			title="Reverse this stock change"
			description="A new line undoes it and both stay on record. Where the change needed approval, so does its reversal."
			confirmLabel="Reverse"
			reasonLabel="Reason (required, audited)"
			messages={{
				failed: 'The change could not be reversed. Try again.',
				forbidden: 'You cannot reverse stock changes.',
				notFound: refused.notFound,
				conflict: 'This change cannot be reversed now. Reload it.'
			}}
			onConfirm={async (reason) => {
				if (c.movement_id) await submitReversal({ movementId: c.movement_id, reason });
			}}
		/>
		<ReasonConfirmDialog
			bind:open={rejecting}
			onOpenChange={(o) => (rejecting = o)}
			title="Reject this request"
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
