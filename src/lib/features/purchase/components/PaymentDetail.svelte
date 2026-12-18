<script lang="ts">
	/** One supplier payment: how it was paid, what it settled and what was left on account. */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		toast,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { isApiError } from '#lib/api/errors.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { loadApplyCreditSheet, loadCreditApplications } from '#lib/features/credit/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { SUPPORT_NAME } from '#lib/utils/attribution.ts';
	import { createCommandIds } from '#lib/utils/command-id.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { cancelPaymentMutation, paymentQuery } from '../queries';
	import type { SupplierPayment } from '../schemas';
	import { paymentTone } from '../view-models';
	import ReasonAction from './ReasonAction.svelte';
	import { paymentMethodLabel } from '#lib/utils/payment-method.ts';

	let { id }: { id: string } = $props();
	const query = paymentQuery(() => id);
	const apply = createDialogState();
	const cancelling = createDialogState();
	const cancel = cancelPaymentMutation();
	// one id per cancel: pressed again after a lost answer it is carried out once
	const ids = createCommandIds();
	const mayRecord = $derived(session.canAny(P.purchasePaymentsRecord));
	const mayRead = $derived(session.canAny(P.purchasePaymentsRead));
	const facts = (p: SupplierPayment): DescriptionItem[] => [
		{ label: 'Supplier', value: p.supplier_name },
		{ label: 'Amount', value: formatMoney(p.amount_paise) },
		{ label: 'Method', value: paymentMethodLabel(p.method) },
		{ label: 'Reference', value: p.reference, mono: true },
		{ label: 'Paid on', value: formatDate(p.paid_on) },
		// only LeadKart support is named: the payment carries no member
		...(p.created_by_support ? [{ label: 'Recorded by', value: SUPPORT_NAME }] : []),
		{ label: 'Applied to bills', value: formatMoney(p.applied_paise) },
		{ label: 'On account', value: formatMoney(p.on_account_paise) },
		...(p.cancelled_at
			? [
					{ label: 'Cancelled', value: formatDate(p.cancelled_at) },
					{ label: 'Why', value: p.cancel_reason, multiline: true, span: 2 as const }
				]
			: [])
	];

	/** cancelled meanwhile: nothing to ask again; the payment is read again and shows it */
	async function cancelPayment(reason: string) {
		try {
			const req = { id, reason };
			await cancel.mutateAsync({ ...req, commandId: ids.idFor(req) });
			ids.settled();
		} catch (e) {
			if (isApiError(e) && e.code === 'already_cancelled') {
				toast.info(codeCopy('already_cancelled') ?? 'This was already cancelled.');
				return;
			}
			throw e;
		}
	}
</script>

<QueryState {query} noun="payment" notFound="This payment doesn't exist or you don't have access.">
	{#snippet children(p)}
		{@const cancelled = p.cancelled_at !== null}
		{@const canApply = mayRecord && !cancelled && p.on_account_paise > 0}
		<DetailPane
			testId="supplier-payment-detail"
			footer={mayRecord && !cancelled ? paymentFooter : undefined}
		>
			{#snippet title()}{p.number} · {p.supplier_name}{/snippet}
			{#snippet meta()}<p>Supplier payment · {formatDate(p.paid_on)}</p>{/snippet}
			{#snippet badge()}
				{@const tone = cancelled
					? paymentTone(p)
					: {
							label: p.on_account_paise > 0 ? 'Part on account' : 'Settled',
							variant: paymentTone(p).variant
						}}
				<Badge variant={tone.variant}>{tone.label}</Badge>
			{/snippet}

			<DescriptionList items={facts(p)} />

			{#if mayRead}
				<LazyComponent
					load={loadCreditApplications}
					props={{
						side: 'supplier' as const,
						filter: { source_id: p.id },
						heading: 'Set against',
						emptyText: 'None of this payment is set against a bill yet.',
						canUndo: mayRecord && !cancelled
					}}
				/>
			{/if}
		</DetailPane>

		{#snippet paymentFooter()}
			<Button variant="ghost" onclick={() => cancelling.show()}>Cancel payment</Button>
			<span class="flex gap-2">
				{#if canApply}<Button onclick={() => apply.show()}>Apply credit</Button>{/if}
			</span>
		{/snippet}

		<LazyComponent
			load={loadApplyCreditSheet}
			when={apply.open}
			onerror={() => (apply.open = false)}
			props={{
				side: 'supplier' as const,
				open: apply.open,
				onOpenChange: apply.onOpenChange,
				party: { id: p.supplier_id, name: p.supplier_name },
				source: {
					kind: 'payment',
					id: p.id,
					number: p.number,
					availablePaise: p.on_account_paise
				}
			}}
		/>
	{/snippet}
</QueryState>

<ReasonAction
	bind:open={cancelling.open}
	onOpenChange={cancelling.onOpenChange}
	title="Cancel payment"
	description="The bills it paid will owe again. The payment keeps its number."
	confirmLabel="Cancel payment"
	onConfirm={cancelPayment}
/>
