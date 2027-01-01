<script lang="ts">
	/**
	 * The three steps of a cheque that need something typed: the bank's return memo (a bounce), handing it back to the
	 * drawer, and the Section 138 demand notice. One dialog, three small forms; Go has the last word on each (a stale
	 * screen is a 409 the dialog reads).
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import {
		DatePicker,
		FormDialog,
		NumberInput,
		Select,
		TextareaField
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { rupeesToPaise } from '#lib/utils/money.ts';
	import { onField } from '#lib/api/on-field.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import {
		bounceChequeMutation,
		complaintChequeMutation,
		customerDuesQuery,
		noticeChequeMutation,
		returnChequeMutation
	} from '../queries';
	import {
		bounceFormSchema,
		complaintFormSchema,
		noticeFormSchema,
		returnFormSchema,
		type ChequeDto
	} from '../schemas';
	import { allocationLabel, returnReasonOptions } from '../view-models';

	type Props = {
		cheque: ChequeDto;
		kind: 'bounce' | 'return' | 'notice' | 'complaint' | null;
		onClose: () => void;
	};
	let { cheque, kind, onClose }: Props = $props();
	const chequeId = $derived(cheque.id);

	const bounce = bounceChequeMutation();
	const handBack = returnChequeMutation();
	const notice = noticeChequeMutation();
	const complaint = complaintChequeMutation();
	useResetOnChange(() => kind, bounce, handBack, notice, complaint);
	const submitBounce = createCommandSubmit(bounce, () => kind);
	const submitReturn = createCommandSubmit(handBack, () => kind);
	const close = (o: boolean) => {
		if (!o) onClose();
	};
	const reasons = returnReasonOptions();

	// The bounce charge is fixed on an order. A cheque that pays orders names one of them (blank is the first invoiced);
	// one that pays none names any open invoice of the customer, or waives the charge.
	const pays = $derived(cheque.allocations.length > 0);
	const dues = customerDuesQuery(() => (kind === 'bounce' && !pays ? cheque.customer_lead_id : ''));
	const chargeOrders = $derived(
		pays
			? cheque.allocations.map((a) => ({ value: a.order_id, label: allocationLabel(a) }))
			: (dues.data ?? []).flatMap((d) =>
					d.order_id ? [{ value: d.order_id, label: `Invoice ${d.invoice_number}` }] : []
				)
	);
</script>

<FormDialog
	open={kind === 'bounce'}
	onOpenChange={close}
	title="Record the bounce"
	description="What the bank's return memo says. If the cheque had already cleared, the money is taken back and the customer owes it again. If the reason is a Section 138 one, the notice clock starts from the memo date."
	submitLabel="Record bounce"
	schema={bounceFormSchema}
	initial={() => ({
		reason: 'insufficient_funds' as const,
		memo_received_on: '',
		bank_charge_rupees: 0,
		charged_order_id: ''
	})}
	onSubmit={async (v) => {
		try {
			await submitBounce({
				id: chequeId,
				req: {
					reason: v.reason,
					memo_received_on: v.memo_received_on || undefined,
					bank_charge_paise: rupeesToPaise(v.bank_charge_rupees ?? 0),
					// blank leaves it to the company's standard bounce charge; an explicit 0 waives it
					customer_charge_paise:
						v.customer_charge_rupees === undefined
							? undefined
							: rupeesToPaise(v.customer_charge_rupees),
					charged_order_id: v.charged_order_id || undefined
				}
			});
		} catch (e) {
			throw onField(e, {
				bounce_charge_needs_order: 'charged_order_id',
				invalid_date: 'memo_received_on'
			});
		}
	}}
	formId="cheque-bounce-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Reason on the memo"
			name="reason"
			bind:value={form.values.reason as string}
			options={reasons}
			required
			error={form.errors.reason}
		/>
		<DatePicker
			label="Memo received on (blank is today)"
			name="memo_received_on"
			valueString={form.values.memo_received_on ?? ''}
			onValueStringChange={(v) => (form.values.memo_received_on = v)}
			error={form.errors.memo_received_on}
		/>
		<NumberInput
			label="Bank's charge"
			name="bank_charge_rupees"
			prefix="₹"
			min={0}
			precision={2}
			bind:value={
				() => form.values.bank_charge_rupees || null,
				(v) => (form.values.bank_charge_rupees = v ?? 0)
			}
			error={form.errors.bank_charge_rupees}
		/>
		<NumberInput
			label="Charge to the customer"
			name="customer_charge_rupees"
			prefix="₹"
			min={0}
			precision={2}
			hint="Blank uses the company's standard charge. 0 waives it."
			bind:value={
				() => form.values.customer_charge_rupees ?? null,
				(v) => (form.values.customer_charge_rupees = v ?? undefined)
			}
			error={form.errors.customer_charge_rupees}
		/>
		{#snippet chargedOrder()}
			<Select
				label="Order that owes the charge"
				name="charged_order_id"
				bind:value={
					() => form.values.charged_order_id ?? '', (v) => (form.values.charged_order_id = v)
				}
				options={chargeOrders}
				placeholder={pays ? 'The first invoiced order' : 'Pick an order, or set the charge to 0'}
				hint={pays
					? 'Re-allocating the cheque later never moves the charge.'
					: 'This cheque pays no order: name the order that owes the charge, or waive it with 0.'}
				error={form.errors.charged_order_id}
			/>
		{/snippet}
		{#if pays}
			{@render chargedOrder()}
		{:else}
			<!-- not when it pays orders: a disabled read stays pending -->
			<QueryState query={dues} noun="this customer's open invoices">
				{#snippet children()}
					{@render chargedOrder()}
				{/snippet}
			</QueryState>
		{/if}
	{/snippet}
</FormDialog>

<FormDialog
	open={kind === 'return'}
	onOpenChange={close}
	title="Hand the cheque back"
	description="The cheque goes back to the customer. Nothing is deleted; the number is free to be used again."
	submitLabel="Hand back"
	schema={returnFormSchema}
	initial={() => ({ reason: '' })}
	onSubmit={async (v) => {
		await submitReturn({ id: chequeId, req: { reason: v.reason } });
	}}
	formId="cheque-return-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextareaField
			label="Why"
			name="reason"
			required
			maxlength={300}
			bind:value={() => form.values.reason ?? '', (v) => (form.values.reason = v)}
			error={form.errors.reason}
		/>
	{/snippet}
</FormDialog>

<FormDialog
	open={kind === 'notice'}
	onOpenChange={close}
	title="Record the demand notice"
	description="The day the Section 138 notice was sent, and the day it was served on the drawer. The drawer has 15 days from service to pay."
	submitLabel="Record notice"
	schema={noticeFormSchema}
	initial={() => ({ sent_on: '', served_on: '' })}
	onSubmit={async (v) => {
		try {
			await notice.mutateAsync({
				id: chequeId,
				req: { sent_on: v.sent_on, served_on: v.served_on || undefined }
			});
		} catch (e) {
			throw onField(e, { invalid_date: 'sent_on' });
		}
	}}
	formId="cheque-notice-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<DatePicker
			label="Sent on"
			name="sent_on"
			required
			valueString={form.values.sent_on ?? ''}
			onValueStringChange={(v) => (form.values.sent_on = v)}
			error={form.errors.sent_on}
		/>
		<DatePicker
			label="Served on (when known)"
			name="served_on"
			valueString={form.values.served_on ?? ''}
			onValueStringChange={(v) => (form.values.served_on = v)}
			error={form.errors.served_on}
		/>
	{/snippet}
</FormDialog>

<FormDialog
	open={kind === 'complaint'}
	onOpenChange={close}
	title="Record the complaint"
	description="The day the Section 138 complaint was filed in court. It needs a served notice and the drawer's days to pay to be over."
	submitLabel="Record complaint"
	schema={complaintFormSchema}
	initial={() => ({ filed_on: '' })}
	onSubmit={async (v) => {
		try {
			await complaint.mutateAsync({ id: chequeId, req: { filed_on: v.filed_on || undefined } });
		} catch (e) {
			throw onField(e, { invalid_date: 'filed_on' });
		}
	}}
	formId="cheque-complaint-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<DatePicker
			label="Filed on (blank is today)"
			name="filed_on"
			valueString={form.values.filed_on ?? ''}
			onValueStringChange={(v) => (form.values.filed_on = v)}
			error={form.errors.filed_on}
		/>
	{/snippet}
</FormDialog>
