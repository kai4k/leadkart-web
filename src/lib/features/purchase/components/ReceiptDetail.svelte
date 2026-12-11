<script lang="ts">
	/**
	 * One goods receipt: what came in, batch by batch (with its dates and MRP), what was rejected, what has been billed,
	 * and the bills entered against it. The stock is already in the godown: a receipt is never edited, a mistake is put
	 * right by a stock adjustment or a return.
	 */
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
	import { receiptQuery } from '../queries';
	import type { GoodsReceipt } from '../schemas';
	import { billingTone, canBillReceipt } from '../view-models';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();

	const query = receiptQuery(() => id);
	const bill = createDialogState();
	const mayBill = $derived(session.canAny(P.purchaseBillsManage));

	const facts = (g: GoodsReceipt): DescriptionItem[] => [
		{ label: 'Supplier', value: g.supplier_name },
		{ label: "Supplier's reference", value: g.supplier_ref },
		{ label: 'Received on', value: formatDate(g.received_on) },
		...(g.notes ? [{ label: 'Notes', value: g.notes, span: 2 as const, multiline: true }] : [])
	];

	const linked = (g: GoodsReceipt) => [
		...(g.purchase_order_id
			? [
					{
						href: resolve('/(app)/purchase/orders/[[id=uuid]]', { id: g.purchase_order_id }),
						label: 'The purchase order',
						app: 'purchase' as const
					}
				]
			: []),
		...g.bills.map((b) => ({
			href: resolve('/(app)/purchase/bills/[[id=uuid]]', { id: b.id }),
			label: b.number,
			app: 'purchase' as const
		}))
	];
</script>

<QueryState
	{query}
	noun="goods receipt"
	notFound="This goods receipt doesn't exist or you don't have access."
>
	{#snippet children(g)}
		{@const tone = billingTone(g.billing)}
		<DetailPane
			testId="goods-receipt-detail"
			footer={mayBill && canBillReceipt(g.billing) ? receiptFooter : undefined}
		>
			{#snippet title()}{g.number} · {g.supplier_name}{/snippet}
			{#snippet meta()}<p>Goods receipt · {formatDate(g.received_on)}</p>{/snippet}
			{#snippet badge()}<Badge variant={tone.variant}>{tone.label}</Badge>{/snippet}

			<DescriptionList items={facts(g)} />

			<LinesTable
				heading="Goods received"
				testId="receipt-lines-table"
				columns={[
					{ label: 'Item' },
					{ label: 'Batch' },
					{ label: 'Expiry' },
					{ label: 'MRP', figure: true },
					{ label: 'Rate', figure: true },
					{ label: 'Received', figure: true },
					{ label: 'Free', figure: true },
					{ label: 'Rejected', figure: true },
					{ label: 'Billed', figure: true }
				]}
				rows={g.lines.map((l) => [
					l.description,
					l.batch_number ?? '',
					l.expiry_date ? formatDate(l.expiry_date) : '',
					l.mrp_paise ? formatMoney(l.mrp_paise) : '',
					formatMoney(l.rate_paise),
					l.received_qty,
					l.free_qty,
					l.rejected_qty,
					l.billed_qty
				])}
			/>

			<LinkedRecords label="Related records" items={linked(g)} />
		</DetailPane>

		{#snippet receiptFooter()}
			<Button onclick={() => bill.show()}>Enter the bill</Button>
		{/snippet}

		<LazyComponent
			load={() => import('./BillFormSheet.svelte')}
			when={bill.open}
			onerror={() => (bill.open = false)}
			props={{ open: bill.open, onOpenChange: bill.onOpenChange, receipt: g }}
		/>
	{/snippet}
</QueryState>
