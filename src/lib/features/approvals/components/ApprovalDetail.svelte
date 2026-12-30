<script lang="ts">
	/**
	 * One discount or write-off request, in the detail pane: the document and customer it is about, the value against
	 * the requester's own limit (a meter), the reason, and how it was decided. The decisions offered come from Go's
	 * answer only (`can_decide`, `can_withdraw`): Go holds the rule (above in the chain, senior, permitted, limit
	 * covers it). Approve is the one primary action; Reject takes a reason.
	 */
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ConfirmButton from '#lib/components/feedback/ConfirmButton.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { Alert, Badge, Button, DescriptionList, Progress } from '#lib/components/ui/index.ts';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import {
		approvalQuery,
		approveApprovalMutation,
		rejectApprovalMutation,
		withdrawApprovalMutation
	} from '../queries';
	import type { Approval } from '../schemas';
	import { approvalAmount, approvalMeter, approvalState, decisionLine } from '../view-models';

	let { id }: { id: string } = $props();

	const detail = approvalQuery(() => id);
	const approve = approveApprovalMutation();
	const submitApprove = createRowSubmit(approve, () => detail.data);
	const reject = rejectApprovalMutation();
	const withdraw = withdrawApprovalMutation();
	const mayDecide = $derived(
		offers(session.capabilities, 'POST /v1/orders/approvals/{approvalId}/approve') &&
			offers(session.capabilities, 'POST /v1/orders/approvals/{approvalId}/reject')
	);
	const mayWithdraw = $derived(
		offers(session.capabilities, 'POST /v1/orders/approvals/{approvalId}/cancel')
	);
	let rejecting = $state(false);

	function related(a: Approval) {
		return [
			...(a.quotation_id && session.canAny(P.ordersQuotationsRead)
				? [
						{
							href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
								kind: 'quotations',
								id: a.quotation_id
							}),
							label: `Quotation ${a.ref}`,
							app: 'orders' as const
						}
					]
				: []),
			...(a.order_id && session.canAny(P.ordersOrdersRead)
				? [
						{
							href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
								kind: 'orders',
								id: a.order_id
							}),
							label: `Order ${a.ref}`,
							app: 'orders' as const
						}
					]
				: []),
			// The customer opens only where the lead is surely in the caller's read scope (APR-M10): a company-wide
			// reader, or the requester (Go let them ask on that lead). An approver whose scope does not reach the lead
			// would land on a not-found page; the customer's name is in the facts above either way.
			...(session.canAny(P.crmLeadsRead) &&
			(session.canAny(P.crmLeadsReadAll) ||
				a.requester_membership_id === session.principal?.membershipId)
				? [
						{
							href: resolve('/(app)/leads/[id=uuid]', { id: a.customer_lead_id }),
							label: a.customer_name || 'Customer',
							app: 'leads' as const
						}
					]
				: [])
		];
	}

	const refused = {
		failed: 'The request could not be rejected. Try again.',
		forbidden: 'You cannot decide this request.',
		notFound: 'This request is no longer available to you.',
		conflict: 'This request has just been decided. Reload it.'
	};

	// Approve and Withdraw fail inline (their mutations skip the toast): Go's code says why (an amount no
	// longer owed, a limit that changed, someone else decided first), else the line for the status.
	const decisionFailure = $derived.by(() => {
		const err = approve.error ?? withdraw.error;
		if (!err) return null;
		return describeError(err, {
			fallback: 'The decision could not be saved. Try again.',
			status: { 403: refused.forbidden, 404: refused.notFound, 409: refused.conflict }
		});
	});
</script>

<QueryState query={detail} noun="request" notFound="This request is no longer available to you.">
	{#snippet children(a)}
		{@const state = approvalState(a.state)}
		{@const meter = approvalMeter(a)}
		{@const decided = decisionLine(a)}
		<DetailPane
			testId="approval-detail"
			footer={(mayDecide && a.can_decide) || (mayWithdraw && a.can_withdraw) ? actions : undefined}
		>
			{#snippet title()}<span data-testid="approval-title">
					{a.kind === 'discount' ? 'Discount' : 'Write-off'} · {a.ref}
				</span>{/snippet}
			{#snippet meta()}<p>
					{a.requester_name || 'Someone'} · {formatDateTime(a.created_at)}
				</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			{#if decisionFailure}
				<Alert variant="tray" tone="danger" data-testid="approval-decision-error">
					{decisionFailure}
				</Alert>
			{/if}
			<Progress
				variant="meter"
				label={a.kind === 'discount' ? 'Discount against the limit' : 'Write-off against the limit'}
				value={meter.value}
				max={meter.max}
				valueLabel={meter.label}
			/>
			<DescriptionList
				items={[
					{ label: 'Asked', value: approvalAmount(a, a.value) },
					{ label: "Requester's limit", value: approvalAmount(a, a.limit) },
					{ label: 'Customer', value: a.customer_name || null },
					{ label: 'Why', value: a.reason, span: 2 as const, multiline: true }
				].filter((f) => f.value)}
			/>
			{#if decided}
				<Alert variant="tray" tone={a.state === 'rejected' ? 'danger' : 'neutral'}>{decided}</Alert>
			{/if}
			<LinkedRecords label="Related records" items={related(a)} />
		</DetailPane>

		{#snippet actions()}
			{#if mayWithdraw && a.can_withdraw}
				<Button
					variant="ghost"
					loading={withdraw.isPending}
					onclick={() => withdraw.mutate({ id: a.id })}
				>
					Withdraw
				</Button>
			{/if}
			{#if mayDecide && a.can_decide}
				<span class="flex gap-2">
					<Button variant="secondary" onclick={() => (rejecting = true)}>Reject</Button>
					<ConfirmButton
						label="Approve"
						description="What was asked for is carried out. This cannot be undone."
						loading={approve.isPending}
						onConfirm={() => void submitApprove({ id: a.id }).catch(() => {})}
					/>
				</span>
			{/if}
		{/snippet}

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
				await reject.mutateAsync({ id: a.id, reason });
			}}
		/>
	{/snippet}
</QueryState>
