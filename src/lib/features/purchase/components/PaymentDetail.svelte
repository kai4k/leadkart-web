<script lang="ts">
	/** One supplier payment: how it was paid, what it settled and what was left on account. */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import { Badge, DescriptionList, type DescriptionItem } from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { paymentQuery } from '../queries';
	import type { SupplierPayment } from '../schemas';
	import { paymentMethodLabel } from '#lib/utils/payment-method.ts';

	let { id }: { id: string } = $props();
	const query = paymentQuery(() => id);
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
		<DetailPane testId="supplier-payment-detail">
			{#snippet title()}{p.number} · {p.supplier_name}{/snippet}
			{#snippet meta()}<p>Supplier payment · {formatDate(p.paid_on)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={p.on_account_paise > 0 ? 'info' : 'success'}>
					{p.on_account_paise > 0 ? 'Part on account' : 'Settled'}
				</Badge>
			{/snippet}

			<DescriptionList items={facts(p)} />
		</DetailPane>
	{/snippet}
</QueryState>
