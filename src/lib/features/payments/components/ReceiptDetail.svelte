<script lang="ts">
	/**
	 * One receipt, in the detail pane: the money a customer paid (how, when, what is left on account, what was paid back),
	 * what it is or was the token of, what was set against it, and the records it links to. A token waits for its order by
	 * event: the pane says so, and offers Try again once Go calls it stalled. "Apply credit" is the one action while money
	 * is on account and the receipt is neither cancelled nor a token; "Refund" sits beside it, and "Cancel receipt" asks what its order does (Go's choices) or
	 * says why it cannot be cancelled now. A cancelled receipt stays, with its number, and offers only its document; what its order did
	 * about it is said, and a step that failed can be dismissed with a reason. What the caller may do comes from their permissions; Go has the last word.
	 */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import {
		earmarkText,
		loadApplyCreditSheet,
		loadCreditApplications,
		loadReceiptRefunds,
		loadRecordRefundSheet,
		receiptQuery,
		orderEffectText,
		receiptState,
		retryReceiptCancellationMutation,
		retryReceiptMutation
	} from '#lib/features/credit/index.ts';
	import { loadDocumentActions } from '#lib/features/documents/index.ts';
	import { leadDetailQuery } from '#lib/features/leads/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { attributedTo } from '#lib/utils/attribution.ts';
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { paymentMethodLabel } from '#lib/utils/payment-method.ts';

	let { id }: { id: string } = $props();

	const query = receiptQuery(() => id);
	// the customer's mobile, for Share, when the caller may read the lead
	const customer = leadDetailQuery(() =>
		session.canAny(P.crmLeadsRead) ? (query.data?.customer_lead_id ?? '') : ''
	);
	const canRecord = $derived(session.canAny(P.ordersPaymentsRecord));
	const apply = createDialogState();
	const refund = createDialogState();
	const cancelling = createDialogState();
	let dismissing = $state(false);
	const loadCancelReceiptDialog = () => import('./CancelReceiptDialog.svelte');
	const loadDismissEffectDialog = () => import('./DismissEffectDialog.svelte');

	// who recorded it, and who cancelled it: LeadKart support is never named
	const names = memberNamesQuery(() => {
		const r = query.data;
		return [
			r?.created_by_membership_id,
			r?.cancelled_by_membership_id,
			r?.order_effect?.dismissal?.dismissed_by_membership_id
		].filter((m): m is string => m !== undefined);
	});
	const nameOf = (membershipId: string) => attributionName(names.data ?? new Map(), membershipId);

	// Try again: the same request under the same id, so a press repeated after a lost answer asks once
	const again = retryReceiptMutation();
	const againCancel = retryReceiptCancellationMutation();
	const submitAgain = createRowSubmit(again, () => query.data);
	const submitCancel = createRowSubmit(againCancel, () => query.data);
	async function tryAgain(cancelled: boolean) {
		const req = { id };
		try {
			await (cancelled ? submitCancel : submitAgain)(req);
		} catch {
			/* said in the tray */
		}
	}
</script>

<QueryState {query} noun="receipt" notFound="This receipt is no longer available to you.">
	{#snippet children(r)}
		{@const state = receiptState(r)}
		{@const cancelled = r.cancelled_at !== undefined}
		{@const waiting = !cancelled && r.earmark === 'pending'}
		{@const canApply = canRecord && !cancelled && r.earmark !== 'pending' && r.earmark !== 'held'}
		{@const hasMoney = canApply && r.on_account_paise > 0}
		{@const refusal = r.cancel?.refusal}
		{@const canCancel =
			canRecord && !cancelled && r.cancel !== undefined && refusal !== 'already_cancelled'}
		{@const retrying = canRecord && r.stalled && (waiting || r.order_effect?.status === 'pending')}
		<DetailPane testId="receipt-detail" footer={receiptFooter}>
			{#snippet title()}<span class={cancelled ? 'line-through' : undefined}>
					{r.number} · {r.customer_name || 'Customer'}
				</span>{/snippet}
			{#snippet meta()}<p>Receipt · {formatDate(r.received_on)}</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			<SettlingTray
				testId="receipt"
				moving={waiting}
				stalled={r.stalled}
				canRetry={canRecord}
				waiting="The order takes this money as its advance in a moment."
				error={again.error}
				errorFallback="The receipt could not be sent again. Try again."
			/>
			<SettlingTray
				testId="receipt-effect"
				moving={cancelled && r.order_effect?.status === 'pending'}
				stalled={r.stalled}
				canRetry={canRecord}
				waiting="Changing the order…"
				error={againCancel.error}
				errorFallback="The cancellation could not be sent again. Try again."
			/>
			{#if r.order_effect && r.order_effect.status !== 'pending'}
				{@const effect = r.order_effect}
				<Alert
					variant="tray"
					tone={effect.status === 'failed' ? 'warning' : 'info'}
					role="note"
					data-testid="receipt-order-effect"
				>
					{orderEffectText(effect)}
					{#if effect.status === 'failed' && r.order_id && session.canAny(P.ordersOrdersRead)}
						<Button
							variant="link"
							size="sm"
							href={resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
								kind: 'orders',
								id: r.order_id
							})}
						>
							Open the order
						</Button>
					{/if}
					{#if effect.dismissal}
						<span data-testid="receipt-effect-dismissal">
							Dismissed {formatDate(effect.dismissal.dismissed_at)} by {attributedTo(
								{
									bySupport: effect.dismissal.dismissed_by_support,
									membershipId: effect.dismissal.dismissed_by_membership_id
								},
								nameOf
							)}: {effect.dismissal.reason}
						</span>
					{:else if effect.status === 'failed' && canRecord}
						<Button size="sm" variant="secondary" onclick={() => (dismissing = true)}>
							Dismiss
						</Button>
					{/if}
				</Alert>
			{/if}
			{#if refusal && refusal !== 'already_cancelled' && !cancelled}
				<Alert variant="tray" tone="info" role="note" data-testid="receipt-cancel-refusal">
					{codeCopy(refusal)}
				</Alert>
			{/if}
			{#if earmarkText(r) && !waiting}
				<Alert variant="tray" tone="info" role="note" data-testid="receipt-earmark">
					{earmarkText(r)}
				</Alert>
			{/if}

			<DescriptionList
				items={[
					{ label: 'Amount', value: formatMoney(r.amount_paise) },
					{ label: 'On account', value: formatMoney(r.on_account_paise) },
					{ label: 'Refunded', value: r.refunded_paise ? formatMoney(r.refunded_paise) : null },
					{ label: 'Method', value: paymentMethodLabel(r.method) },
					{ label: 'Reference', value: r.reference || null },
					{ label: 'Received on', value: formatDate(r.received_on) },
					{
						label: 'Recorded by',
						value: attributedTo(
							{ bySupport: r.created_by_support, membershipId: r.created_by_membership_id },
							nameOf
						)
					},
					{ label: 'Cancelled', value: r.cancelled_at ? formatDate(r.cancelled_at) : null },
					{
						label: 'Cancelled by',
						value: r.cancelled_at
							? attributedTo(
									{
										bySupport: r.cancelled_by_support,
										membershipId: r.cancelled_by_membership_id
									},
									nameOf
								)
							: null
					},
					{ label: 'Why', value: r.cancel_reason || null, multiline: true, span: 2 as const },
					{ label: 'Notes', value: r.notes || null, multiline: true, span: 2 as const }
				].filter((f) => f.value)}
			/>

			{#if session.canAny(P.ordersPaymentsRead)}
				<LazyComponent
					load={loadCreditApplications}
					props={{
						side: 'customer' as const,
						filter: { source_id: r.id },
						heading: 'Set against',
						emptyText: 'None of this money is set against a bill yet.',
						canUndo: canRecord
					}}
				/>
				<LazyComponent
					load={loadReceiptRefunds}
					props={{ refunds: r.refunds, canUndo: canRecord }}
				/>
			{/if}

			<LinkedRecords
				label="Related records"
				items={[
					...(r.order_id && session.canAny(P.ordersOrdersRead)
						? [
								{
									href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
										kind: 'orders',
										id: r.order_id
									}),
									label: r.order_number ? `Order ${r.order_number}` : 'This order',
									app: 'orders' as const
								}
							]
						: []),
					...(r.from_order_id && session.canAny(P.ordersOrdersRead)
						? [
								{
									href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
										kind: 'orders',
										id: r.from_order_id
									}),
									label: r.from_order_number
										? `Kept from cancelled order ${r.from_order_number}`
										: 'Kept from a cancelled order',
									app: 'orders' as const
								}
							]
						: []),
					...(session.canAny(P.crmLeadsRead)
						? [
								{
									href: resolve('/(app)/leads/[id=uuid]', { id: r.customer_lead_id }),
									label: r.customer_name || 'Customer',
									app: 'leads' as const
								}
							]
						: [])
				]}
			/>
		</DetailPane>

		{#snippet receiptFooter()}
			<LazyComponent
				load={loadDocumentActions}
				props={{
					source: { kind: 'receipt' as const, id: r.id },
					title: 'Receipt',
					number: r.number,
					recipientPhone: customer.data?.phone_e164,
					canShare: true
				}}
			/>
			{#if retrying}
				<Button
					loading={again.isPending || againCancel.isPending}
					onclick={() => tryAgain(cancelled)}
				>
					Try again
				</Button>
			{:else}
				{#if canCancel}
					<Button
						variant="secondary"
						disabled={refusal !== undefined}
						onclick={() => cancelling.show()}
					>
						Cancel receipt
					</Button>
				{/if}
				{#if hasMoney}
					<Button variant="secondary" onclick={() => refund.show()}>Refund</Button>
					<Button onclick={() => apply.show()}>Apply credit</Button>
				{/if}
			{/if}
		{/snippet}

		<LazyComponent
			load={loadCancelReceiptDialog}
			when={cancelling.open}
			onerror={() => (cancelling.open = false)}
			props={{
				receipt: r,
				open: cancelling.open,
				onOpenChange: cancelling.onOpenChange
			}}
		/>
		<LazyComponent
			load={loadDismissEffectDialog}
			when={dismissing}
			onerror={() => (dismissing = false)}
			props={{ receiptId: r.id, open: dismissing, onOpenChange: (o: boolean) => (dismissing = o) }}
		/>
		<LazyComponent
			load={loadApplyCreditSheet}
			when={apply.open}
			onerror={() => (apply.open = false)}
			props={{
				side: 'customer' as const,
				open: apply.open,
				onOpenChange: apply.onOpenChange,
				party: { id: r.customer_lead_id, name: r.customer_name },
				source: {
					kind: 'receipt',
					id: r.id,
					number: r.number,
					availablePaise: r.on_account_paise
				}
			}}
		/>
		<LazyComponent
			load={loadRecordRefundSheet}
			when={refund.open}
			onerror={() => (refund.open = false)}
			props={{
				open: refund.open,
				onOpenChange: refund.onOpenChange,
				from: { kind: 'receipt' as const, id: r.id },
				customerName: r.customer_name,
				maxPaise: r.on_account_paise
			}}
		/>
	{/snippet}
</QueryState>
