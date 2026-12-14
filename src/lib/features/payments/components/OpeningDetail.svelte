<script lang="ts">
	/**
	 * What a customer owed at the cut-over to LeadKart (an opening receivable, imported from the old books): one open
	 * bill or the ledger difference, what was received against it, what their opening credits cover and what is still
	 * owed, with its payments. It is its own resource (`GET /orders/opening-receivables/{id}`), not an invoice: it takes
	 * receipts (the footer's one action, for a caller who may record payments), never a cheque, a reminder or a new due
	 * date. A negative opening is a credit (an advance received): nothing to collect.
	 */
	import { resolve } from '$app/paths';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import BillNumberDialog from '#lib/components/form/BillNumberDialog.svelte';
	import MissingFieldsTray from '#lib/components/feedback/MissingFieldsTray.svelte';
	import { Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { PaymentDialog } from '#lib/features/orders/index.ts';
	import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
	import { fillOpeningBillNumberMutation, openingReceivableQuery } from '../queries';
	import { dueDistance, openingFacts, openingStatusView } from '../view-models';

	let { id }: { id: string } = $props();

	const detail = openingReceivableQuery(() => id);
	const canRecord = $derived(session.canAny(P.ordersPaymentsRecord));
	// a bill an import landed without its number takes one, once, from whoever imports Open bills (lane OA)
	const canFill = $derived(session.canAny(P.ordersCustomersImport));
	const fill = fillOpeningBillNumberMutation();
	let paying = $state(false);
	let numbering = $state(false);
</script>

<QueryState
	query={detail}
	noun="opening balance"
	notFound="This opening balance is no longer available to you."
>
	{#snippet children(r)}
		{@const status = openingStatusView(r.status)}
		<!-- an on-account receipt is a credit (lane OA): never owed, never due, never paid (Go 409 on_account_not_payable) -->
		{@const owed = r.kind !== 'on_account' && r.outstanding_paise > 0}
		{@const numberless = r.missing_fields.some((g) => g.field === 'bill_number')}
		<DetailPane testId="opening-detail" footer={canRecord && owed ? openingFooter : undefined}>
			{#snippet title()}{r.customer_name || 'Customer'}{/snippet}
			{#snippet meta()}<p>
					{r.number} · from the old books, billed {formatDate(r.bill_date)}
				</p>{/snippet}
			{#snippet badge()}<Badge variant={status.variant}>{status.label}</Badge>{/snippet}

			<MissingFieldsTray
				kind="opening_receivable"
				gaps={r.missing_fields}
				children={canFill && numberless ? addNumber : undefined}
			/>

			<DescriptionList
				items={[
					{ label: 'Due', value: owed ? `${formatDate(r.due_on)} · ${dueDistance(r)}` : null },
					...openingFacts(r)
				]}
			/>

			<section class="stack stack-tight" aria-label="Payments" data-testid="opening-payments">
				<h3 class="h6">Payments</h3>
				{#each r.payments as p (p.id)}
					<ListRow>
						{#snippet title()}{paymentMethodLabel(p.method)}{/snippet}
						{#snippet sub()}{p.external_reference ||
								(p.kind === 'refund' ? 'Refund' : 'Receipt')}{/snippet}
						{#snippet meta()}{formatDateTime(p.received_at)}{/snippet}
						{#snippet amount()}{formatMoney(p.amount_paise)}{/snippet}
					</ListRow>
				{:else}
					<p class="text-muted-foreground text-sm">No payment received yet.</p>
				{/each}
			</section>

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
		</DetailPane>

		{#snippet addNumber()}
			<Button variant="secondary" size="sm" onclick={() => (numbering = true)}>
				Add bill number
			</Button>
		{/snippet}

		{#snippet openingFooter()}
			<Button onclick={() => (paying = true)}>Record payment</Button>
		{/snippet}

		<BillNumberDialog
			open={numbering}
			onOpenChange={(o) => (numbering = o)}
			party={r.customer_name || 'The customer'}
			onSubmit={(bill_number) => fill.mutateAsync({ id: r.id, req: { bill_number } })}
		/>

		<PaymentDialog
			opening={r.id}
			kind="full"
			suggested={r.outstanding_paise}
			open={paying}
			onOpenChange={(o) => (paying = o)}
		/>
	{/snippet}
</QueryState>
