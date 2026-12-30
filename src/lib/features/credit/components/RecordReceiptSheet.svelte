<script lang="ts">
	/**
	 * Record money from a customer: the one way in, as a receipt (`POST /orders/receipts`). With `earmarkOrderId` it is
	 * the token of an order waiting for one (nothing is set against bills: the order takes it in a moment). Otherwise it
	 * is money received, set against the customer's open invoices and opening bills as it is entered, and what is left
	 * stays on their account. A bill the sheet was opened from (`prefill.target`) is filled from the amount and follows
	 * it until the person edits a line. A cheque is not money until it clears: choosing it hands over to the register.
	 * Go decides what is refused; the sheet only says where.
	 */
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { _ } from 'svelte-i18n';
	import { ValidationError } from '#lib/api/api-errors.ts';
	import { onField, onFieldNames } from '#lib/api/on-field.ts';
	import {
		Combobox,
		DatePicker,
		FormSheet,
		NumberInput,
		TextareaField
	} from '#lib/components/form/index.ts';
	import OpenBillsSettlement from '#lib/components/form/OpenBillsSettlement.svelte';
	import PaymentFields from '#lib/components/form/PaymentFields.svelte';
	import { Alert } from '#lib/components/ui/index.ts';
	import { createLeadPicker } from '#lib/features/leads/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { openChequeHandoff } from '#lib/utils/cheque-handoff.ts';
	import { toApplications, type SettlementLine } from '#lib/utils/bill-application-lines.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import { openBillsQuery, recordReceiptMutation } from '../queries';
	import { receiptFormSchema, type RecordReceiptBody } from '../schemas';
	import { settlementRefusal } from '../settlement-refusal';
	import type { RecordReceiptSheetProps } from '../lazy';

	let {
		open = $bindable(false),
		onOpenChange,
		customer,
		earmarkOrderId,
		prefill,
		chequeAt,
		onRecorded
	}: RecordReceiptSheetProps = $props();

	const record = recordReceiptMutation();
	useResetOnChange(() => open, record);
	// one id per submit: a press sent again after a lost answer records the receipt once, a changed form is a new one
	const submit = createCommandSubmit(record, () => open);
	const picker = createLeadPicker();

	const token = $derived(Boolean(earmarkOrderId));
	let leadId = $state('');
	let leadName = $state('');
	$effect.pre(() => {
		if (!open) return;
		untrack(() => {
			leadId = customer?.lead_id ?? '';
			leadName = customer?.name ?? '';
		});
	});
	// the bills are read while the sheet is open, for the customer chosen, and never for a token
	// Go's 422 `below_advance` names the sum, which a field code cannot carry
	let belowAdvance = $state<string>();
	const owing = openBillsQuery('customer', () => (open && !token ? leadId : ''));

	// the order a cheque is for, when the sheet was opened from one
	const chequeOrderId = $derived(earmarkOrderId ?? prefill?.orderId);
	// an opening bill is never paid by cheque (a cheque is the register's, for an order)
	const methods = $derived(
		prefill?.target?.kind === 'opening'
			? (['upi', 'neft', 'rtgs', 'imps', 'cash', 'card_offline'] as const)
			: (['upi', 'neft', 'rtgs', 'imps', 'cash', 'card_offline', 'cheque'] as const)
	);

	// what is set against the bills, only when something is: a receipt of no bills stays on account
	function applicationsOf(lines: SettlementLine<'invoice' | 'opening'>[]) {
		const applications = toApplications(lines);
		return applications.length > 0 ? { applications } : {};
	}

	// the prefilled bill's line follows the amount until a line is edited by hand
	let auto = 0;
	function follow(
		lines: SettlementLine<'invoice' | 'opening'>[],
		rupees: number
	): SettlementLine<'invoice' | 'opening'>[] {
		const t = prefill?.target;
		if (!t) return lines;
		const owed = owing.data?.find((b) => b.id === t.id)?.outstanding_paise;
		const next = paiseToRupees(Math.min(rupeesToPaise(rupees), owed ?? Number.MAX_SAFE_INTEGER));
		const untouched = lines.every((l) => l.amount_rupees === (l.id === t.id ? auto : 0));
		if (!untouched) return lines;
		auto = next;
		return lines.map((l) => (l.id === t.id ? { ...l, amount_rupees: next } : l));
	}

	function handOffCheque(rupees: number) {
		if (!leadId) return;
		onOpenChange(false);
		const paise = rupeesToPaise(rupees || 0);
		openChequeHandoff(
			chequeAt ?? resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'due' }),
			{
				customer_lead_id: leadId,
				customer_name: leadName,
				order_id: chequeOrderId,
				amount_paise: paise > 0 ? paise : prefill?.amountPaise
			}
		);
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title={token ? 'Record advance' : 'Record receipt'}
	description={token
		? "The money the customer paid as this order's advance."
		: 'Money received from a customer, and the bills it settles.'}
	submitLabel="Record receipt"
	schema={receiptFormSchema}
	initial={() => {
		const t = prefill?.target;
		const start = prefill?.amountPaise ?? 0;
		auto = t ? paiseToRupees(start) : 0;
		belowAdvance = undefined;
		return {
			customer_lead_id: customer?.lead_id ?? '',
			amount_rupees: start ? paiseToRupees(start) : 0,
			method: 'upi' as const,
			reference: '',
			received_on: businessDay(new Date()),
			notes: '',
			applications: t ? [{ kind: t.kind, id: t.id, amount_rupees: auto }] : []
		};
	}}
	onSubmit={async (v) => {
		belowAdvance = undefined;
		const paise = rupeesToPaise(v.amount_rupees);
		const req: RecordReceiptBody = {
			customer_lead_id: v.customer_lead_id,
			amount_paise: paise,
			// a cheque is handed off before this runs; Go refuses it here (`cheque_payment_use_register`)
			method: v.method as RecordReceiptBody['method'],
			reference: v.reference || undefined,
			notes: v.notes || undefined,
			received_on: v.received_on,
			// a token carries its order and nothing else; money received carries the bills it is set against
			...(earmarkOrderId ? { order_id: earmarkOrderId } : applicationsOf(v.applications))
		};
		try {
			const made = await submit({ req });
			if (made) onRecorded?.(made);
		} catch (e) {
			// Go names a refused line by its place in what was sent: said on the line of the form it came from
			if (e instanceof ValidationError && e.fields.amount_paise === 'below_advance')
				belowAdvance = $_('form.errors.belowAdvance', {
					values: { amount: e.copyValues?.required ?? '' }
				});
			const named = onFieldNames(e, { amount_paise: 'amount_rupees' });
			throw onField(settlementRefusal(named, v.applications, 'applications'), {
				payment_duplicate_reference: 'reference',
				date_in_future: 'received_on',
				cheque_payment_use_register: 'method'
			});
		}
	}}
	formId="record-receipt-form"
	validateOn="blur"
	errorLines={{ 404: 'That customer, order or bill was not found.' }}
>
	{#snippet fields(form)}
		{#if customer}
			<p class="text-muted-foreground text-sm" data-testid="receipt-customer">{customer.name}</p>
		{:else}
			<Combobox
				label="Customer"
				name="customer_lead_id"
				placeholder="Type a name"
				options={picker.options}
				value={form.values.customer_lead_id}
				selectedLabel={leadName}
				onValueChange={(v) => {
					form.values.customer_lead_id = v;
					leadId = v;
					leadName = picker.options.find((o) => o.value === v)?.label ?? '';
					form.values.applications = [];
				}}
				onInput={(q) => picker.setQuery(q)}
				loading={picker.loading}
				emptyState={picker.emptyState}
				required
				error={form.errors.customer_lead_id}
			/>
			{#if picker.failed}
				<Alert variant="destructive">The search could not be completed. Try again.</Alert>
			{/if}
		{/if}
		<div class="grid grid-cols-2 gap-3">
			<NumberInput
				label="Amount"
				name="amount_rupees"
				prefix="₹"
				min={0}
				precision={2}
				required
				bind:value={
					() => form.values.amount_rupees || null,
					(v) => {
						form.values.amount_rupees = v ?? 0;
						belowAdvance = undefined;
						form.values.applications = follow(form.values.applications, v ?? 0);
					}
				}
				error={belowAdvance ?? form.errors.amount_rupees}
			/>
			<DatePicker
				label="Received on"
				name="received_on"
				required
				valueString={form.values.received_on}
				onValueStringChange={(v) => (form.values.received_on = v)}
				error={form.errors.received_on}
			/>
			<PaymentFields
				{methods}
				bind:method={
					() => form.values.method as string,
					(v) => (form.values.method = v as typeof form.values.method)
				}
				bind:reference={form.values.reference}
				methodHint={methods.includes('cheque' as never)
					? 'A cheque is logged in the cheque register: it is money once it clears.'
					: undefined}
				onMethodChange={(m) => {
					if (m === 'cheque') handOffCheque(form.values.amount_rupees);
				}}
				referenceLabel="Reference (UTR or transaction number)"
				methodError={form.errors.method}
				referenceError={form.errors.reference}
			/>
		</div>
		{#if token}
			<p class="text-muted-foreground text-sm">The order takes this as its advance in a moment.</p>
		{:else if form.values.customer_lead_id}
			<OpenBillsSettlement
				{owing}
				bind:lines={form.values.applications}
				amountPaise={rupeesToPaise(form.values.amount_rupees)}
				amountLabel="Set against this bill"
				name="applications"
				errors={form.errors}
				emptyText="No bill is owing. The receipt will wait on the customer's account."
			/>
		{/if}
		<TextareaField
			label="Notes"
			name="notes"
			maxlength={2000}
			bind:value={form.values.notes}
			error={form.errors.notes}
		/>
	{/snippet}
</FormSheet>
