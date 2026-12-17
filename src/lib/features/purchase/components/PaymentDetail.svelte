<script lang="ts">
	/** One supplier payment: how it was paid, what it settled and what was left on account. */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { loadApplyCreditSheet, loadCreditApplications } from '#lib/features/credit/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { paymentQuery } from '../queries';
	import type { SupplierPayment } from '../schemas';
	import { paymentMethodLabel } from '#lib/utils/payment-method.ts';

	let { id }: { id: string } = $props();
	const query = paymentQuery(() => id);
	const apply = createDialogState();
	const mayRecord = $derived(session.canAny(P.purchasePaymentsRecord));
	const mayRead = $derived(session.canAny(P.purchasePaymentsRead));
	const facts = (p: SupplierPayment): DescriptionItem[] => [
		{ label: 'Supplier', value: p.supplier_name },
		{ label: 'Amount', value: formatMoney(p.amount_paise) },
		{ label: 'Method', value: paymentMethodLabel(p.method) },
		{ label: 'Reference', value: p.reference, mono: true },
		{ label: 'Paid on', value: formatDate(p.paid_on) },
		{ label: 'Applied to bills', value: formatMoney(p.applied_paise) },
		{ label: 'On account', value: formatMoney(p.on_account_paise) }
	];
</script>

<QueryState {query} noun="payment" notFound="This payment doesn't exist or you don't have access.">
	{#snippet children(p)}
		{@const canApply = mayRecord && p.on_account_paise > 0}
		<DetailPane testId="supplier-payment-detail" footer={canApply ? paymentFooter : undefined}>
			{#snippet title()}{p.number} · {p.supplier_name}{/snippet}
			{#snippet meta()}<p>Supplier payment · {formatDate(p.paid_on)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={p.on_account_paise > 0 ? 'info' : 'success'}>
					{p.on_account_paise > 0 ? 'Part on account' : 'Settled'}
				</Badge>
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
						canUndo: mayRecord
					}}
				/>
			{/if}
		</DetailPane>

		{#snippet paymentFooter()}
			<Button onclick={() => apply.show()}>Apply credit</Button>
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
