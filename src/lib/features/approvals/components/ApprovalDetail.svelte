<script lang="ts">
	/**
	 * One discount or write-off request, in the detail pane: the document and customer it is about, the value against
	 * the requester's own limit (a meter), the reason, and how it was decided. The decisions offered come from Go's
	 * answer only (`can_decide`, `can_withdraw`): Go holds the rule (above in the chain, senior, permitted, limit
	 * covers it). Approve is the one primary action; Reject takes a reason.
	 */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { Alert, Badge, Button, DescriptionList, Progress } from '#lib/components/ui/index.ts';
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
	const reject = rejectApprovalMutation();
	const withdraw = withdrawApprovalMutation();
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
			...(session.canAny(P.crmLeadsRead)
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
</script>

<QueryState query={detail} noun="request" notFound="This request is no longer available to you.">
	{#snippet children(a)}
		{@const state = approvalState(a.state)}
		{@const meter = approvalMeter(a)}
		{@const decided = decisionLine(a)}
		<DetailPane
			testId="approval-detail"
			footer={a.can_decide || a.can_withdraw ? actions : undefined}
		>
			{#snippet title()}<span data-testid="approval-title"
					>{a.kind === 'discount' ? 'Discount' : 'Write-off'} · {a.ref}</span
				>{/snippet}
			{#snippet meta()}<p>
					{a.requester_name || 'Someone'} · {formatDateTime(a.created_at)}
				</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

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
			{#if a.can_withdraw}
				<Button
					variant="ghost"
					loading={withdraw.isPending}
					onclick={() => withdraw.mutate({ id: a.id })}>Withdraw</Button
				>
			{/if}
			{#if a.can_decide}
				<span class="flex gap-2">
					<Button variant="secondary" onclick={() => (rejecting = true)}>Reject</Button>
					<Button loading={approve.isPending} onclick={() => approve.mutate({ id: a.id })}
						>Approve</Button
					>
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
