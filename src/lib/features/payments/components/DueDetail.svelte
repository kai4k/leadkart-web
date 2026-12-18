<script lang="ts">
	/**
	 * One invoice's receivable, in the detail pane: what is owed and how late, what cheques are promised against it, the
	 * reminders already sent, and the records it links to. The footer carries the ONE main action (record a payment);
	 * a reminder, a cheque and a new due date sit beside it. What the caller may do comes from their permissions; Go has
	 * the last word.
	 */
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import ContactActions from '#lib/components/data/ContactActions.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import {
		loadApplyCreditSheet,
		loadCreditApplications,
		loadCreditToApply,
		loadRecordReceiptSheet
	} from '#lib/features/credit/index.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { openChequeHandoff } from '#lib/utils/cheque-handoff.ts';
	import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import type { ReceivableDetail } from '../schemas';
	import { logReminderMutation, receivableQuery } from '../queries';
	import { dueDistance, dueStatusView, inChequesNote, paymentReminderText } from '../view-models';
	import { invoiceCredit } from '#lib/utils/invoice-credit.ts';
	import CustomerAccountTray from './CustomerAccountTray.svelte';
	import DueDateDialog from './DueDateDialog.svelte';
	import ReminderDialog from './ReminderDialog.svelte';

	let { id }: { id: string } = $props();

	const detail = receivableQuery(() => id);
	const canRecord = $derived(session.canAny(P.ordersPaymentsRecord));
	const canMoveDue = $derived(session.canAny(P.ordersCreditManage));
	const logWhatsapp = logReminderMutation();

	let dialog = $state<'payment' | 'due' | 'reminder' | null>(null);
	const apply = createDialogState();
	const canReadPayments = $derived(session.canAny(P.ordersPaymentsRead));
	const close = (o: boolean) => {
		if (!o) dialog = null;
	};

	// "Pay by cheque" is the cheque register's one form: the Record cheque sheet opens for this customer, with this
	// invoice first and what no other cheque already promises as the amount
	function payByCheque(r: ReceivableDetail) {
		openChequeHandoff(`${page.url.pathname}${page.url.search}`, {
			customer_lead_id: r.customer_lead_id,
			customer_name: r.customer_name,
			order_id: r.order_id,
			amount_paise: Math.max(r.outstanding_paise - r.in_cheques_paise, 0)
		});
	}
</script>

<QueryState query={detail} noun="invoice" notFound="This invoice is no longer available to you.">
	{#snippet children(r)}
		{@const status = dueStatusView(r.status)}
		{@const open = r.outstanding_paise > 0}
		<!-- an invoice paid more than it billed is a credit of the customer's, to set against another bill -->
		{@const credit = invoiceCredit(r)}
		{@const canApply = canRecord && credit > 0 && !r.settling}
		<DetailPane
			testId="due-detail"
			footer={(canRecord && open) || canApply ? dueFooter : undefined}
		>
			{#snippet title()}<span data-testid="due-title">
					{r.customer_name || 'Customer'}
				</span>{/snippet}
			{#snippet meta()}<p>{r.invoice_number} · issued {formatDate(r.issued_at)}</p>{/snippet}
			{#snippet badge()}
				<Badge variant={status.variant}>{status.label}</Badge>
				<ContactActions
					size="md"
					phone={r.customer_phone_e164}
					name={r.customer_name || 'Customer'}
					whatsappText={paymentReminderText(r)}
					onWhatsapp={() =>
						// the chat opens with the reminder text; the reminder is logged as it goes out
						canRecord && open
							? logWhatsapp.mutate({
									id: r.invoice_id,
									req: { channel: 'whatsapp', note: 'Opened WhatsApp with the reminder text' }
								})
							: undefined}
				/>
			{/snippet}

			<DescriptionList
				items={[
					{ label: 'Due', value: `${formatDate(r.due_on)} · ${dueDistance(r)}` },
					credit > 0
						? { label: 'In credit', value: formatMoney(credit) }
						: { label: 'Owed', value: formatMoney(r.outstanding_paise) },
					{ label: 'Billed', value: formatMoney(r.billed_paise) },
					{ label: 'Received', value: formatMoney(r.received_paise) },
					{
						label: 'Credit applied',
						value: r.applied_in_paise ? formatMoney(r.applied_in_paise) : null
					},
					{
						label: 'Applied to bills',
						value: r.applied_out_paise ? formatMoney(r.applied_out_paise) : null
					},
					{ label: 'Credited', value: r.credited_paise ? formatMoney(r.credited_paise) : null },
					{
						label: 'Written off',
						value: r.written_off_paise ? formatMoney(r.written_off_paise) : null
					},
					// GOR-M14: bounce charges owed on top of the bill are part of what is owed
					{
						label: 'Bounce charges',
						value: r.charges_paise ? formatMoney(r.charges_paise) : null
					},
					{ label: 'By cheque', value: inChequesNote(r) || null },
					{
						label: 'Last reminded',
						value: r.last_reminded_at ? formatDateTime(r.last_reminded_at) : null
					}
				].filter((f) => f.value)}
			/>

			<CustomerAccountTray leadId={r.customer_lead_id} />

			{#if credit > 0 && r.settling}
				<p class="text-muted-foreground text-meta" data-testid="credit-settling">
					{codeCopy('order_settling')}
				</p>
			{/if}

			{#if open && canReadPayments && r.customer_credit_to_apply_paise > 0}
				<!-- what the customer holds unapplied; a warning while this bill is overdue -->
				<LazyComponent
					load={loadCreditToApply}
					props={{
						side: 'customer' as const,
						party: { id: r.customer_lead_id, name: r.customer_name },
						overdue: r.status === 'overdue',
						canApply: canRecord
					}}
				/>
			{/if}

			{#if open && (canMoveDue || canRecord)}
				<div class="flex flex-wrap gap-2">
					{#if canMoveDue}
						<Button size="sm" variant="secondary" onclick={() => (dialog = 'due')}>
							Change due date
						</Button>
					{/if}
					{#if canRecord}
						<Button size="sm" variant="secondary" onclick={() => (dialog = 'reminder')}>
							<Icon icon={Plus} size="xs" /> Log a reminder
						</Button>
					{/if}
				</div>
			{/if}

			{#if canReadPayments && r.invoice_id}
				<LazyComponent
					load={loadCreditApplications}
					props={credit > 0
						? {
								side: 'customer' as const,
								filter: { source_id: r.invoice_id },
								heading: 'Set against',
								emptyText: 'None of this credit is set against a bill yet.',
								canUndo: canRecord
							}
						: {
								side: 'customer' as const,
								filter: { target_id: r.invoice_id },
								heading: 'Paid by',
								emptyText: 'No receipt or credit is set against this bill yet.',
								canUndo: canRecord
							}}
				/>
			{/if}

			<section class="stack stack-tight" aria-label="Reminders" data-testid="due-reminders">
				<h3 class="h6">Reminders</h3>
				{#each r.reminders as m (m.id)}
					<ListRow>
						{#snippet title()}{m.channel}{/snippet}
						{#snippet sub()}{m.note || 'No note'}{/snippet}
						{#snippet meta()}{formatDateTime(m.reminded_at)}{/snippet}
					</ListRow>
				{:else}
					<p class="text-muted-foreground text-sm">No reminder sent yet.</p>
				{/each}
			</section>

			<LinkedRecords
				label="Related records"
				items={[
					...(session.canAny(P.ordersOrdersRead)
						? [
								{
									href: resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
										kind: 'orders',
										id: r.order_id
									}),
									label: `Order of ${r.invoice_number}`,
									app: 'orders' as const
								}
							]
						: []),
					...(session.canAny(P.crmLeadsRead)
						? [
								{
									href: resolve('/(app)/leads/[id=uuid]', { id: r.customer_lead_id }),
									label: r.customer_name || 'Customer',
									app: 'leads' as const
								}
							]
						: [])
				]}
			/>
		</DetailPane>

		{#snippet dueFooter()}
			{#if open && canRecord}
				<Button variant="ghost" onclick={() => payByCheque(r)}>Pay by cheque</Button>
				<Button onclick={() => (dialog = 'payment')}>Record receipt</Button>
			{:else}
				<Button onclick={() => apply.show()}>Apply credit</Button>
			{/if}
		{/snippet}

		{#if canApply && r.invoice_id}
			<LazyComponent
				load={loadApplyCreditSheet}
				when={apply.open}
				onerror={() => (apply.open = false)}
				props={{
					side: 'customer' as const,
					open: apply.open,
					onOpenChange: apply.onOpenChange,
					party: { id: r.customer_lead_id, name: r.customer_name },
					source: {
						kind: 'invoice',
						id: r.invoice_id,
						number: r.invoice_number,
						availablePaise: credit
					}
				}}
			/>
		{/if}

		<LazyComponent
			load={loadRecordReceiptSheet}
			when={dialog === 'payment'}
			onerror={() => (dialog = null)}
			props={{
				open: dialog === 'payment',
				onOpenChange: close,
				customer: { lead_id: r.customer_lead_id, name: r.customer_name },
				prefill: {
					amountPaise: r.outstanding_paise > 0 ? r.outstanding_paise : undefined,
					target: { kind: 'invoice' as const, id: r.invoice_id },
					orderId: r.order_id
				},
				chequeAt: `${page.url.pathname}${page.url.search}`
			}}
		/>
		<DueDateDialog
			invoiceId={r.invoice_id}
			dueOn={r.due_on}
			open={dialog === 'due'}
			onOpenChange={close}
		/>
		<ReminderDialog invoiceId={r.invoice_id} open={dialog === 'reminder'} onOpenChange={close} />
	{/snippet}
</QueryState>
