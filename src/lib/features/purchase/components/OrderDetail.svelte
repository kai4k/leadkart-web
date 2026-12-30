<script lang="ts">
	/**
	 * One purchase order: its lines with what has come in and what is still open, the goods receipts booked against it, and
	 * the steps its state allows. A draft can be changed and placed; a placed order takes goods in; an order that will not
	 * be filled in full is closed short, with a reason; one nothing has arrived against can be cancelled, with a reason.
	 * There is no approval step: whoever may manage orders places them.
	 */
	import { goto } from '$app/navigation';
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
	import { loadDocumentActions } from '#lib/features/documents/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import {
		cancelOrderMutation,
		orderQuery,
		placeOrderMutation,
		shortCloseOrderMutation
	} from '../queries';
	import type { PurchaseOrderDto } from '../schemas';
	import { orderLineOpen, orderSteps, orderTaxable, orderTone } from '../view-models';
	import LinesTable from '#lib/components/data/LinesTable.svelte';
	import ReasonAction from './ReasonAction.svelte';

	let { id }: { id: string } = $props();

	const query = orderQuery(() => id);
	const place = placeOrderMutation();
	const cancel = cancelOrderMutation();
	const shortClose = shortCloseOrderMutation();
	const edit = createDialogState();
	const receive = createDialogState();

	/** The receipt just booked opens, so Stock's answer (received, or refused and why) is watched where the person is. */
	function openReceipt(receiptId: string) {
		// not-a-guard: opens the record that was just made
		void goto(resolve('/(app)/purchase/receipts/[[id=uuid]]', { id: receiptId }));
	}
	const cancelling = createDialogState();
	const closing = createDialogState();
	const mayManage = $derived(session.canAny(P.purchaseOrdersManage));
	const mayReceive = $derived(session.canAny(P.purchaseReceiptsManage));

	const facts = (o: PurchaseOrderDto): DescriptionItem[] => [
		{ label: 'Supplier', value: o.supplier_name },
		{ label: 'Expected on', value: o.expected_on ? formatDate(o.expected_on) : null },
		{ label: 'Taxable value', value: formatMoney(orderTaxable(o)) },
		{ label: 'Order value with GST', value: formatMoney(o.total_paise) },
		...(o.reason ? [{ label: 'Reason', value: o.reason, span: 2 as const, multiline: true }] : []),
		...(o.notes ? [{ label: 'Notes', value: o.notes, span: 2 as const, multiline: true }] : [])
	];

	const linkedReceipts = (o: PurchaseOrderDto) =>
		o.receipts.map((r) => ({
			href: resolve('/(app)/purchase/receipts/[[id=uuid]]', { id: r.id }),
			label: r.number,
			app: 'purchase' as const
		}));
</script>

<QueryState
	{query}
	noun="purchase order"
	notFound="This purchase order doesn't exist or you don't have access."
>
	{#snippet children(o)}
		{@const tone = orderTone(o.state)}
		{@const steps = orderSteps(o.state)}
		<!-- a draft has nothing to print yet, and a cancelled order is not sent to anyone -->
		{@const printable = o.state !== 'draft' && o.state !== 'cancelled'}
		{@const hasActions =
			mayManage &&
			(steps.edit || steps.cancel || steps.shortClose || (steps.receive && mayReceive))}
		<DetailPane
			testId="purchase-order-detail"
			footer={hasActions || (steps.receive && mayReceive) || printable ? orderFooter : undefined}
		>
			{#snippet title()}{o.number} · {o.supplier_name}{/snippet}
			{#snippet meta()}<p>Purchase order · {formatDate(o.created_at)}</p>{/snippet}
			{#snippet badge()}<Badge variant={tone.variant}>{tone.label}</Badge>{/snippet}

			<DescriptionList items={facts(o)} />

			<LinesTable
				heading="Lines"
				testId="order-lines-table"
				columns={[
					{ label: 'Item' },
					{ label: 'Ordered', figure: true },
					{ label: 'Free', figure: true },
					{ label: 'Rate', figure: true },
					{ label: 'Received', figure: true },
					{ label: 'Open', figure: true }
				]}
				rows={o.lines.map((l) => [
					l.description,
					l.ordered_qty,
					l.free_qty,
					formatMoney(l.rate_paise),
					l.received_qty,
					orderLineOpen(l)
				])}
			/>

			<LinkedRecords label="Goods received" items={linkedReceipts(o)} />
		</DetailPane>

		{#snippet orderFooter()}
			<span class="flex gap-2">
				{#if mayManage && steps.cancel}
					<Button variant="ghost" onclick={() => cancelling.show()}>Cancel order</Button>
				{/if}
				{#if printable}
					<LazyComponent
						load={loadDocumentActions}
						props={{
							source: { kind: 'purchase-order', id },
							title: 'Purchase order',
							number: o.number,
							canShare: true
						}}
					/>
				{/if}
			</span>
			<span class="flex gap-2">
				{#if mayManage && steps.edit}<Button variant="secondary" onclick={() => edit.show()}>
						Change
					</Button>{/if}
				{#if mayManage && steps.shortClose}<Button
						variant="secondary"
						onclick={() => closing.show()}
					>
						Close short
					</Button>{/if}
				{#if mayManage && steps.place}
					<Button loading={place.isPending} onclick={() => place.mutate({ id })}>
						Place order
					</Button>
				{/if}
				{#if mayReceive && steps.receive}<Button onclick={() => receive.show()}>
						Receive goods
					</Button>{/if}
			</span>
		{/snippet}

		<LazyComponent
			load={() => import('./OrderFormSheet.svelte')}
			when={edit.open}
			onerror={() => (edit.open = false)}
			props={{ open: edit.open, onOpenChange: edit.onOpenChange, order: o }}
		/>
		<LazyComponent
			load={() => import('./ReceiptFormSheet.svelte')}
			when={receive.open}
			onerror={() => (receive.open = false)}
			props={{
				open: receive.open,
				onOpenChange: receive.onOpenChange,
				order: o,
				onCreated: openReceipt
			}}
		/>
	{/snippet}
</QueryState>

<ReasonAction
	bind:open={cancelling.open}
	onOpenChange={cancelling.onOpenChange}
	title="Cancel purchase order"
	description="The supplier is no longer expected to deliver against this order. This cannot be undone."
	confirmLabel="Cancel order"
	onConfirm={async (reason) => {
		await cancel.mutateAsync({ id, reason });
	}}
/>
<ReasonAction
	bind:open={closing.open}
	onOpenChange={closing.onOpenChange}
	title="Close order short"
	description="Nothing more is expected against this order. What is still open is dropped."
	confirmLabel="Close order"
	onConfirm={async (reason) => {
		await shortClose.mutateAsync({ id, reason });
	}}
/>
