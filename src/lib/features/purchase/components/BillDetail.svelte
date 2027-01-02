<script lang="ts">
	/**
	 * One supplier bill: its lines, the GST by head (CGST + SGST within the state, IGST between states), what is paid,
	 * returned and still owing, and when it falls due. A bill whose rate is above the purchase order's is held: it shows
	 * why, and someone who may manage bills accepts the difference to release it. Paying and returning goods start from
	 * here, already filled in for this bill. A bill entered wrongly is cancelled with a reason while nothing is settled
	 * against it; it stays, marked Cancelled.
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
		toast,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { createCommandSubmit, createRowSubmit } from '#lib/api/command-submit.ts';
	import { isApiError } from '#lib/api/api-errors.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import ConfirmButton from '#lib/components/feedback/ConfirmButton.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { loadCreditApplications } from '#lib/features/credit/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { formatBps, formatDate, formatMoney } from '#lib/utils/format.ts';
	import { acceptVarianceMutation, billQuery, cancelBillMutation } from '../queries';
	import type { PurchaseBillDto } from '../schemas';
	import {
		BILL_CHARGE_LABEL,
		billTone,
		billTotals,
		dueNote,
		taxText,
		varianceNote
	} from '../view-models';
	import ReasonAction from './ReasonAction.svelte';
	import LinesTable from '#lib/components/data/LinesTable.svelte';

	let { id }: { id: string } = $props();

	const query = billQuery(() => id);
	const accept = acceptVarianceMutation();
	const cancel = cancelBillMutation();
	// one id per cancel: pressed again after a lost answer it is carried out once
	const cancelling = createDialogState();
	const submit = createCommandSubmit(cancel, () => cancelling.open);
	const submitAccept = createRowSubmit(accept, () => query.data);
	const pay = createDialogState();
	const giveBack = createDialogState();
	const edit = createDialogState();
	const mayManage = $derived(session.canAny(P.purchaseBillsManage));
	const mayPay = $derived(session.canAny(P.purchasePaymentsRecord));
	const mayRead = $derived(session.canAny(P.purchasePaymentsRead));
	// the version on screen when the checker was asked; one read since is refused by Go (409 version_conflict)
	let askedVersion = 0;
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
			value: b.cancellation
				? formatDate(b.due_on)
				: `${formatDate(b.due_on)} · ${dueNote(b.due_on, b.outstanding_paise)}`
		},
		{ label: 'Input tax credit', value: b.itc_eligible ? 'Claimed' : 'Not claimed' },
		{ label: 'Financial year', value: b.fiscal_year },
		...(b.cancellation
			? [
					{ label: 'Cancelled', value: formatDate(b.cancellation.cancelled_at) },
					{ label: 'Cancelled by', value: b.cancellation.cancelled_by_name },
					{ label: 'Why', value: b.cancellation.reason, multiline: true, span: 2 as const }
				]
			: [])
	];
	/** cancelled meanwhile: nothing to ask again; the bill is read again and shows it */
	async function cancelBill(reason: string) {
		try {
			const req = { id, reason };
			await submit(req);
		} catch (e) {
			if (isApiError(e) && e.code === 'already_cancelled') {
				toast.info(codeCopy('already_cancelled') ?? 'This was already cancelled.');
				return;
			}
			throw e;
		}
	}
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
		{@const tone = billTone(b)}
		{@const live = b.status === 'live'}
		{@const held = live ? varianceNote(b.review) : null}
		{@const canPay = live && mayPay && b.outstanding_paise > 0 && b.review === 'ok'}
		{@const canAccept = live && b.review === 'needs_review' && mayAccept(b)}
		<DetailPane
			testId="purchase-bill-detail"
			footer={(live && mayManage) || canPay || canAccept ? billFooter : undefined}
		>
			{#snippet title()}{b.number} · {b.supplier_name}{/snippet}
			{#snippet meta()}<p>Supplier bill · {formatDate(b.bill_date)}</p>{/snippet}
			{#snippet badge()}<Badge variant={tone.variant}>{tone.label}</Badge>{/snippet}

			{#if held}<Alert variant="warning" data-testid="bill-variance">{held}</Alert>{/if}

			{#if b.cancellation && !b.cancellation.receipts_released}
				<Alert variant="info" data-testid="bill-releasing">
					The goods receipts are taking these quantities back. They can be billed again in a moment.
				</Alert>
			{/if}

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
					...(b.discount_paise ? [{ label: 'Discount', figure: true }] : []),
					{ label: 'Taxable', figure: true },
					{ label: 'Tax' }
				]}
				rows={b.lines.map((l) => [
					l.description,
					l.hsn ?? '',
					formatBps(l.gst_rate_bps),
					l.qty,
					formatMoney(l.rate_paise),
					...(b.discount_paise ? [formatMoney(l.discount_paise)] : []),
					formatMoney(l.taxable_paise),
					taxText(l.cgst_paise, l.sgst_paise, l.igst_paise)
				])}
			/>

			{#if b.charges.length}
				<LinesTable
					heading="Charges"
					testId="bill-charges-table"
					columns={[
						{ label: 'Charge' },
						{ label: 'GST' },
						{ label: 'Amount', figure: true },
						{ label: 'Tax' }
					]}
					rows={b.charges.map((c) => [
						c.label || BILL_CHARGE_LABEL[c.kind],
						c.gst_rate_bps === null ? 'No GST' : formatBps(c.gst_rate_bps),
						formatMoney(c.amount_paise),
						c.gst_rate_bps === null ? '' : taxText(c.cgst_paise, c.sgst_paise, c.igst_paise)
					])}
				/>
			{/if}

			<DescriptionList items={billTotals(b)} />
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
			{#if live && mayManage}
				<Button variant="ghost" onclick={() => cancelling.show()}>Cancel bill</Button>
			{/if}
			{#if live && mayManage && b.review === 'needs_review'}
				<Button variant="ghost" onclick={() => edit.show()}>Edit</Button>
			{/if}
			{#if canAccept}
				<ConfirmButton
					label="Accept the difference"
					variant="secondary"
					description="The bill is accepted as it was entered. This cannot be undone."
					loading={accept.isPending}
					onOpen={() => (askedVersion = b.version)}
					onConfirm={() => void submitAccept({ id, version: askedVersion }).catch(() => {})}
				/>
			{:else if live && mayManage && b.review !== 'needs_review'}
				<Button variant="ghost" onclick={() => giveBack.show()}>Return goods</Button>
			{/if}
			{#if canPay}<Button onclick={() => pay.show()}>Pay this bill</Button>{/if}
		{/snippet}

		<ReasonAction
			bind:open={cancelling.open}
			onOpenChange={cancelling.onOpenChange}
			title="Cancel bill {b.number}"
			description="For a bill entered wrongly. It stays on record as cancelled, and its supplier invoice number can be entered again."
			confirmLabel="Cancel bill"
			conflict={codeCopy('bill_has_settlements')}
			onConfirm={cancelBill}
		/>
		<LazyComponent
			load={() => import('./BillFormSheet.svelte')}
			when={edit.open}
			onerror={() => (edit.open = false)}
			props={{ open: edit.open, onOpenChange: edit.onOpenChange, bill: b }}
		/>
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
