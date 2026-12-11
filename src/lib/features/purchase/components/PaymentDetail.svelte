<script lang="ts">
	/** One supplier payment: how it was paid, the bills it settled and what was left on account (applied to a later bill). */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { paymentQuery } from '../queries';
	import type { SupplierPayment } from '../schemas';
	import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();
	const query = paymentQuery(() => id);
	const apply = createDialogState();
	// fetched when it is first opened (a person who only reads never loads it)
	const allocateSheet = () => import('./AllocateOnAccountSheet.svelte');
	// money a payment holds on account is set against later bills by whoever may record payments (Go's gate)
	const mayApply = $derived(session.canAny(P.purchasePaymentsRecord));

	const facts = (p: SupplierPayment): DescriptionItem[] => [
		{ label: 'Supplier', value: p.supplier_name },
		{ label: 'Amount', value: formatMoney(p.amount_paise) },
		{ label: 'Method', value: paymentMethodLabel(p.method) },
		{ label: 'Reference', value: p.reference, mono: true },
		{ label: 'Paid on', value: formatDate(p.paid_on) },
		{ label: 'On account', value: formatMoney(p.on_account_paise) }
	];
	const linked = (p: SupplierPayment) =>
		p.allocations.map((a) => ({
			href: resolve('/(app)/purchase/bills/[[id=uuid]]', { id: a.bill_id }),
			label: `Bill · ${formatMoney(a.amount_paise)}`,
			app: 'purchase' as const
		}));
</script>

<QueryState {query} noun="payment" notFound="This payment doesn't exist or you don't have access.">
	{#snippet children(p)}
		<DetailPane
			testId="supplier-payment-detail"
			footer={mayApply && p.on_account_paise > 0 ? paymentFooter : undefined}
		>
			{#snippet title()}{p.number} · {p.supplier_name}{/snippet}
			{#snippet meta()}<p>Supplier payment · {formatDate(p.paid_on)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={p.on_account_paise > 0 ? 'info' : 'success'}>
					{p.on_account_paise > 0 ? 'Part on account' : 'Settled'}
				</Badge>
			{/snippet}

			<DescriptionList items={facts(p)} />
			{#if p.allocations.length > 0}
				<LinesTable
					heading="Bills settled"
					testId="payment-bills-table"
					columns={[{ label: 'Bill' }, { label: 'Amount', figure: true }]}
					rows={p.allocations.map((a, i) => [`Bill ${i + 1}`, formatMoney(a.amount_paise)])}
				/>
			{/if}
			<LinkedRecords label="Bills" items={linked(p)} />
		</DetailPane>

		{#snippet paymentFooter()}
			<Button onclick={() => apply.show()}>Use money on account</Button>
		{/snippet}

		<LazyComponent
			load={allocateSheet}
			when={apply.open}
			onerror={() => (apply.open = false)}
			props={{ open: apply.open, onOpenChange: apply.onOpenChange, payment: p }}
		/>
	{/snippet}
</QueryState>
