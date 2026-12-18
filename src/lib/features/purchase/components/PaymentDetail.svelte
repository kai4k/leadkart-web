<script lang="ts">
	/** One supplier payment: how it was paid, the bills it settled and what was left on account. */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { Badge, DescriptionList, type DescriptionItem } from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { paymentApplicationsQuery, paymentQuery } from '../queries';
	import type { PaymentApplication, SupplierPayment } from '../schemas';
	import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();
	const query = paymentQuery(() => id);
	const applicationsQuery = paymentApplicationsQuery(() => id);
	/** the lines still standing: a reversal and the line it undid are both left out */
	const standing = $derived(
		(applicationsQuery.data ?? []).filter((a) => !a.reverses_id && !a.reversed_by_id)
	);
	const facts = (p: SupplierPayment): DescriptionItem[] => [
		{ label: 'Supplier', value: p.supplier_name },
		{ label: 'Amount', value: formatMoney(p.amount_paise) },
		{ label: 'Method', value: paymentMethodLabel(p.method) },
		{ label: 'Reference', value: p.reference, mono: true },
		{ label: 'Paid on', value: formatDate(p.paid_on) },
		{ label: 'Applied', value: formatMoney(p.applied_paise) },
		{ label: 'On account', value: formatMoney(p.on_account_paise) }
	];
	/** a bill opens in Purchase; an opening payable has no page of its own here */
	const linked = (lines: PaymentApplication[]) =>
		lines
			.filter((a) => a.target_kind === 'bill')
			.map((a) => ({
				href: resolve('/(app)/purchase/bills/[[id=uuid]]', { id: a.target_id }),
				label: `Bill ${a.target_number} · ${formatMoney(a.amount_paise)}`,
				app: 'purchase' as const
			}));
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
			{#if standing.length > 0}
				<LinesTable
					heading="Bills settled"
					testId="payment-bills-table"
					columns={[{ label: 'Bill' }, { label: 'Amount', figure: true }]}
					rows={standing.map((a) => [a.target_number, formatMoney(a.amount_paise)])}
				/>
			{/if}
			<LinkedRecords label="Bills" items={linked(standing)} />
		</DetailPane>
	{/snippet}
</QueryState>
