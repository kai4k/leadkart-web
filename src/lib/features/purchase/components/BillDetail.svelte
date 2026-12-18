<script lang="ts">
	/**
	 * One supplier bill: its lines, the GST by head (CGST + SGST within the state, IGST between states), what is paid,
	 * returned and still owing, and when it falls due. A bill whose rate is above the purchase order's is held: it shows
	 * why, and someone who may manage bills accepts the difference to release it. Paying and returning goods start from
	 * here, already filled in for this bill.
	 */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import {
		Alert,
		Badge,
		Button,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { loadCreditApplications } from '#lib/features/credit/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { formatBps, formatDate, formatMoney } from '#lib/utils/format.ts';
	import { acceptVarianceMutation, billQuery } from '../queries';
	import type { PurchaseBillDto } from '../schemas';
	import { dueNote, owingTone, reviewTone, taxText, varianceNote } from '../view-models';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();

	const query = billQuery(() => id);
	const accept = acceptVarianceMutation();
	const pay = createDialogState();
	const giveBack = createDialogState();
	const mayManage = $derived(session.canAny(P.purchaseBillsManage));
	const mayPay = $derived(session.canAny(P.purchasePaymentsRecord));
	const mayRead = $derived(session.canAny(P.purchasePaymentsRead));
	// releasing a held bill is the checker's step: its own permission, and never the member who entered it (Go: 403
	// own_bill)
	const mayAccept = (b: PurchaseBillDto) =>
		session.canAny(P.purchaseBillsAcceptVariance) &&
		b.created_by_membership_id !== session.principal?.membershipId;

	const facts = (b: PurchaseBillDto): DescriptionItem[] => [
		{ label: 'Supplier', value: b.supplier_name },
		{ label: 'Supplier invoice', value: b.invoice_no, mono: true },
		{ label: 'Bill date', value: formatDate(b.bill_date) },
		{
			label: 'Due on',
			value: `${formatDate(b.due_on)} · ${dueNote(b.due_on, b.outstanding_paise)}`
		},
		{ label: 'Input tax credit', value: b.itc_eligible ? 'Claimed' : 'Not claimed' },
		{ label: 'Financial year', value: b.fiscal_year }
	];
	const totals = (b: PurchaseBillDto): DescriptionItem[] => [
		{ label: 'Taxable value', value: formatMoney(b.taxable_paise) },
		...(b.igst_paise > 0
			? [{ label: 'IGST', value: formatMoney(b.igst_paise) }]
			: [
					{ label: 'CGST', value: formatMoney(b.cgst_paise) },
					{ label: 'SGST', value: formatMoney(b.sgst_paise) }
				]),
		...(b.round_off_paise ? [{ label: 'Round off', value: formatMoney(b.round_off_paise) }] : []),
		{ label: 'Bill total', value: formatMoney(b.total_paise) },
		{ label: 'Paid', value: formatMoney(b.paid_paise) },
		{ label: 'Returned', value: formatMoney(b.debited_paise) },
		{ label: 'Still owing', value: formatMoney(b.outstanding_paise) }
	];
	const linked = (b: PurchaseBillDto) =>
		[...new Set(b.lines.map((l) => l.grn_id))].map((grn) => ({
			href: resolve('/(app)/purchase/receipts/[[id=uuid]]', { id: grn }),
			label: 'Goods receipt',
			app: 'purchase' as const
		}));
</script>

<QueryState
	{query}
	noun="supplier bill"
	notFound="This bill doesn't exist or you don't have access."
>
	{#snippet children(b)}
		{@const tone = b.review === 'needs_review' ? reviewTone(b.review) : owingTone(b)}
		{@const held = varianceNote(b.review)}
		{@const canPay = mayPay && b.outstanding_paise > 0 && b.review === 'ok'}
		{@const canAccept = b.review === 'needs_review' && mayAccept(b)}
		<DetailPane
			testId="purchase-bill-detail"
			footer={(mayManage && b.review !== 'needs_review') || canPay || canAccept
				? billFooter
				: undefined}
		>
			{#snippet title()}{b.number} · {b.supplier_name}{/snippet}
			{#snippet meta()}<p>Supplier bill · {formatDate(b.bill_date)}</p>{/snippet}
			{#snippet badge()}<Badge variant={tone.variant}>{tone.label}</Badge>{/snippet}

			{#if held}<Alert variant="warning" data-testid="bill-variance">{held}</Alert>{/if}

			<DescriptionList items={facts(b)} />

			<LinesTable
				heading="Lines"
				testId="bill-lines-table"
				columns={[
					{ label: 'Item' },
					{ label: 'HSN' },
					{ label: 'GST' },
					{ label: 'Qty', figure: true },
					{ label: 'Rate', figure: true },
					{ label: 'Taxable', figure: true },
					{ label: 'Tax' }
				]}
				rows={b.lines.map((l) => [
					l.description,
					l.hsn ?? '',
					formatBps(l.gst_rate_bps),
					l.qty,
					formatMoney(l.rate_paise),
					formatMoney(l.taxable_paise),
					taxText(l.cgst_paise, l.sgst_paise, l.igst_paise)
				])}
			/>

			<DescriptionList items={totals(b)} />
			<LinkedRecords label="Related records" items={linked(b)} />

			{#if mayRead}
				<LazyComponent
					load={loadCreditApplications}
					props={{
						side: 'supplier' as const,
						filter: { target_id: b.id },
						heading: 'Paid by',
						emptyText: 'No payment or credit is set against this bill yet.',
						canUndo: mayPay
					}}
				/>
			{/if}
		</DetailPane>

		{#snippet billFooter()}
			{#if canAccept}
				<Button
					variant="secondary"
					loading={accept.isPending}
					onclick={() => accept.mutate({ id })}
				>
					Accept the difference
				</Button>
			{:else if mayManage && b.review !== 'needs_review'}
				<Button variant="ghost" onclick={() => giveBack.show()}>Return goods</Button>
			{/if}
			{#if canPay}<Button onclick={() => pay.show()}>Pay this bill</Button>{/if}
		{/snippet}

		<LazyComponent
			load={() => import('./PaymentFormSheet.svelte')}
			when={pay.open}
			onerror={() => (pay.open = false)}
			props={{ open: pay.open, onOpenChange: pay.onOpenChange, bill: b }}
		/>
		<LazyComponent
			load={() => import('./DebitNoteFormSheet.svelte')}
			when={giveBack.open}
			onerror={() => (giveBack.open = false)}
			props={{ open: giveBack.open, onOpenChange: giveBack.onOpenChange, bill: b }}
		/>
	{/snippet}
</QueryState>
