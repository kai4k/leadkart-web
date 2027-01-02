<script lang="ts">
	/**
	 * What a customer owed at the cut-over to LeadKart (an opening receivable, imported from the old books): one open
	 * bill or the ledger difference, what credit was applied to it and what is still owed.
	 * It is its own resource (`GET /orders/opening-receivables/{id}`), not an invoice: it takes
	 * receipts (the footer's one action, for a caller who may record payments), never a cheque, a reminder or a new due
	 * date. A negative opening is a credit (an advance received): nothing to collect.
	 */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import ReasonConfirmDialog from '#lib/components/feedback/ReasonConfirmDialog.svelte';
	import OpeningBillGaps from '#lib/components/feedback/OpeningBillGaps.svelte';
	import { openingLine } from '#lib/components/feedback/opening-words.ts';
	import { Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadDocumentActions } from '#lib/features/documents/index.ts';
	import {
		loadApplyCreditSheet,
		loadCreditApplications,
		loadRecordReceiptSheet
	} from '#lib/features/credit/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { loadCreditNoteRestock, loadCreditNoteReversal } from '#lib/features/orders/index.ts';
	import { noteSign } from '#lib/utils/debit-note-sign.ts';
	import { restockAwaited } from '#lib/utils/restock-wait.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import {
		cancelOpeningReceivableMutation,
		fillOpeningBillNumberMutation,
		openingReceivableQuery
	} from '../queries';
	import { dueDistance, openingFacts, openingStatusView } from '../view-models';

	let { id }: { id: string } = $props();

	const detail = openingReceivableQuery(() => id);
	const canRecord = $derived(session.canAny(P.ordersPaymentsRecord));
	// a bill an import landed without its number takes one, once, from whoever imports Open bills (lane OA)
	const canFill = $derived(session.canAny(P.ordersCustomersImport));
	const fill = fillOpeningBillNumberMutation();
	let paying = $state(false);
	const canReturn = $derived(session.canAny(P.ordersWriteOffsApprove));
	const returning = createDialogState();
	const apply = createDialogState();
	const canReadPayments = $derived(session.canAny(P.ordersPaymentsRead));
	const cancelling = createDialogState();
	const cancel = cancelOpeningReceivableMutation();
	const submitCancel = createCommandSubmit(cancel, () => cancelling.open);
</script>

<QueryState
	query={detail}
	noun="opening balance"
	notFound="This opening balance is no longer available to you."
>
	{#snippet children(r)}
		{@const status = openingStatusView(r.status)}
		<!-- an on-account receipt is a credit (lane OA): never owed, never due, never paid -->
		{@const owed = r.kind !== 'on_account' && r.outstanding_paise > 0}
		<!-- what it holds when it is a credit: an on-account receipt, or a bill the books overpaid -->
		{@const isCredit = r.kind === 'on_account' || r.open_paise < 0}
		{@const credit = isCredit && r.outstanding_paise < 0 ? -r.outstanding_paise : 0}
		{@const canApply = canRecord && credit > 0}
		<!-- goods come back against a numbered bill only (Go refuses the rest) -->
		{@const cancelled = r.status === 'cancelled'}
		{@const returnable = canReturn && !cancelled && r.kind === 'bill' && r.number !== ''}
		<!-- only an entry no money has moved on can be cancelled (Go refuses the rest) -->
		{@const cancellable =
			canFill &&
			!cancelled &&
			r.applied_in_paise === 0 &&
			r.applied_out_paise === 0 &&
			r.credit_notes.length === 0}
		<DetailPane
			testId="opening-detail"
			footer={(canRecord && owed) || canApply || returnable || cancellable
				? openingFooter
				: undefined}
		>
			{#snippet title()}{r.customer_name || 'Customer'}{/snippet}
			{#snippet meta()}<p>{openingLine(r, 'received')}</p>{/snippet}
			{#snippet badge()}<Badge variant={status.variant}>{status.label}</Badge>{/snippet}

			<OpeningBillGaps
				kind="opening_receivable"
				gaps={r.missing_fields}
				party={r.customer_name || 'The customer'}
				fill={canFill && !cancelled
					? {
							send: (bill_number) => fill.mutateAsync({ id: r.id, req: { bill_number } }),
							reset: () => fill.reset()
						}
					: undefined}
			/>

			<DescriptionList
				items={[
					{ label: 'Due', value: owed ? `${formatDate(r.due_on)} · ${dueDistance(r)}` : null },
					...openingFacts(r),
					...(cancelled ? [{ label: 'Cancelled because', value: r.cancel_reason }] : [])
				]}
			/>

			<LinkedRecords
				label="Related records"
				items={session.canAny(P.crmLeadsRead)
					? [
							{
								href: resolve('/(app)/leads/[id=uuid]', { id: r.customer_lead_id }),
								label: r.customer_name || 'Customer',
								app: 'leads' as const
							}
						]
					: []}
			/>

			{#if r.credit_notes.length > 0}
				<section class="stack stack-tight" data-testid="opening-credit-notes">
					<h3 class="h6">Credit notes</h3>
					{#each r.credit_notes as n (n.id)}
						<DescriptionList
							items={[
								{
									label: n.number_display,
									value: `${formatMoney(noteSign(n) * n.amount_paise)} · ${formatDate(n.issued_at)} · ${n.reason}`
								}
							]}
						/>
						<LazyComponent
							load={loadDocumentActions}
							props={{
								source: { kind: 'credit-note' as const, id: n.id },
								title: n.kind === 'debit_note' ? 'Debit note' : 'Credit note',
								number: n.number_display,
								recipientPhone: r.customer_phone_e164,
								canShare: true
							}}
						/>
						{#if !cancelled}
							<LazyComponent load={loadCreditNoteReversal} props={{ note: n, opening: true }} />
						{/if}
						{#if restockAwaited(n)}
							<LazyComponent load={loadCreditNoteRestock} props={{ note: n }} />
						{/if}
					{/each}
				</section>
			{/if}

			{#if canReadPayments}
				<LazyComponent
					load={loadCreditApplications}
					props={isCredit
						? {
								side: 'customer' as const,
								filter: { source_id: r.id },
								heading: 'Set against',
								emptyText: 'None of this credit is set against a bill yet.',
								canUndo: canRecord
							}
						: {
								side: 'customer' as const,
								filter: { target_id: r.id },
								heading: 'Paid by',
								emptyText: 'No receipt or credit is set against this bill yet.',
								canUndo: canRecord
							}}
				/>
			{/if}
		</DetailPane>

		{#snippet openingFooter()}
			{#if cancellable}
				<Button variant="secondary" onclick={() => cancelling.show()}>
					Cancel opening balance
				</Button>
			{/if}
			{#if returnable}
				<Button variant="secondary" onclick={() => returning.show()}>Record a return</Button>
			{/if}
			{#if canRecord && owed}
				<Button onclick={() => (paying = true)}>Record receipt</Button>
			{:else if canApply}
				<Button onclick={() => apply.show()}>Apply credit</Button>
			{/if}
		{/snippet}

		<ReasonConfirmDialog
			open={cancelling.open}
			onOpenChange={cancelling.onOpenChange}
			title="Cancel this opening balance?"
			description="For one imported wrong. Nothing will be owed on it, and its bill number can be imported again. This cannot be undone."
			variant="danger"
			confirmLabel="Cancel balance"
			reasonLabel="Reason (required, audited)"
			reasonMaxLength={500}
			messages={{
				failed: 'This could not be done. Try again.',
				forbidden: "You don't have permission to do this.",
				notFound: "This record isn't in your view any more.",
				conflict: 'Money has already moved on this balance, so it cannot be cancelled.'
			}}
			onConfirm={async (reason) => {
				await submitCancel({ id: r.id, reason });
			}}
		/>

		{#if canApply}
			<LazyComponent
				load={loadApplyCreditSheet}
				when={apply.open}
				onerror={() => (apply.open = false)}
				props={{
					side: 'customer' as const,
					open: apply.open,
					onOpenChange: apply.onOpenChange,
					party: { id: r.customer_lead_id, name: r.customer_name },
					source: { kind: 'opening', id: r.id, number: r.number, availablePaise: credit }
				}}
			/>
		{/if}

		{#if returnable}
			<LazyComponent
				load={() => import('./OpeningReturnSheet.svelte')}
				when={returning.open}
				onerror={() => (returning.open = false)}
				props={{
					id: r.id,
					billNumber: r.number,
					billDate: r.bill_date,
					open: returning.open,
					onOpenChange: returning.onOpenChange
				}}
			/>
		{/if}

		<LazyComponent
			load={loadRecordReceiptSheet}
			when={paying}
			onerror={() => (paying = false)}
			props={{
				open: paying,
				onOpenChange: (o: boolean) => (paying = o),
				customer: { lead_id: r.customer_lead_id, name: r.customer_name },
				prefill: {
					amountPaise: r.outstanding_paise,
					target: { kind: 'opening' as const, id: r.id }
				}
			}}
		/>
	{/snippet}
</QueryState>
