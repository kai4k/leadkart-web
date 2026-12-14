<script lang="ts">
	/**
	 * One goods receipt: what came in, batch by batch (with its dates and MRP), what was rejected, what has been billed,
	 * and the bills entered against it. A receipt is a saga (X4E-5): it reads Pending until Stock takes the goods in,
	 * then Received (a bill can be entered) or Failed (final: its reason is shown and a new receipt is booked); a stalled one
	 * offers Try again. It is never edited: a mistake is put right by a stock adjustment or a return.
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
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import { receiptQuery, retryReceiptMutation } from '../queries';
	import type { GoodsReceipt } from '../schemas';
	import {
		billingTone,
		canBillReceipt,
		canRetrySettling,
		receiptFailure,
		receiptStatus
	} from '../view-models';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();

	const query = receiptQuery(() => id);
	const bill = createDialogState();
	const mayBill = $derived(session.canAny(P.purchaseBillsManage));
	const mayReceive = $derived(session.canAny(P.purchaseReceiptsManage));
	const again = retryReceiptMutation();

	// Try again: the same request, to Inventory, under the same id; a refusal is said in the tray
	async function tryAgain() {
		try {
			await again.mutateAsync({ id });
		} catch {
			/* said in the tray */
		}
	}

	/**
	 * Why Stock refused it, in a sentence: the line (and its item when the receipt holds it), then what is wrong with the
	 * printed field when one is named (the field is the reason, so the code's own advice is left out), else the code's words.
	 */
	function failureText(g: GoodsReceipt): string | null {
		const f = receiptFailure(g);
		if (!f) return null;
		const item = g.lines.find((l) => l.line_no === f.line)?.description;
		return [
			f.line ? `Line ${f.line}${item ? ` (${item})` : ''}:` : '',
			f.field ? `${f.field} ${f.problem}.` : (codeCopy(f.code) ?? 'Stock could not take this in.'),
			`(${formatDateTime(f.at)})`
		]
			.filter(Boolean)
			.join(' ');
	}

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
		{@const status = receiptStatus(g.status)}
		{@const bills = mayBill && g.status === 'received' && canBillReceipt(g.billing)}
		{@const retry = mayReceive && canRetrySettling(g)}
		<DetailPane testId="goods-receipt-detail" footer={bills || retry ? receiptFooter : undefined}>
			{#snippet title()}{g.number} · {g.supplier_name}{/snippet}
			{#snippet meta()}<p>Goods receipt · {formatDate(g.received_on)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={status.variant} data-testid="receipt-status">{status.label}</Badge>
				{#if g.status === 'received'}<Badge variant={tone.variant}>{tone.label}</Badge>{/if}
			{/snippet}

			<SettlingTray
				testId="receipt"
				failure={failureText(g)}
				moving={g.status === 'pending'}
				stalled={g.stalled}
				canRetry={retry}
				waiting="The stock comes in once the receipt is confirmed."
				error={again.error}
				errorFallback="The receipt could not be sent again. Try again."
			/>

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
			{#if retry}
				<Button loading={again.isPending} onclick={tryAgain}>Try again</Button>
			{:else}
				<Button onclick={() => bill.show()}>Enter the bill</Button>
			{/if}
		{/snippet}

		<LazyComponent
			load={() => import('./BillFormSheet.svelte')}
			when={bill.open}
			onerror={() => (bill.open = false)}
			props={{ open: bill.open, onOpenChange: bill.onOpenChange, receipt: g }}
		/>
	{/snippet}
</QueryState>
