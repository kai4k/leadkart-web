<script lang="ts">
	/**
	 * Record money a customer paid, as a receipt (`POST /orders/receipts`): the token of a quoted order (the order takes it
	 * by event), or set against an invoice or an opening bill (owed before LeadKart, imported); never by cheque. The
	 * amount is typed in rupees and sent in paise; `suggested` pre-fills what is due.
	 */
	import { FormDialog, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import PaymentFields from '#lib/components/form/PaymentFields.svelte';
	import { resolve } from '$app/paths';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { onField } from '#lib/api/on-field.ts';
	import { openChequeHandoff } from '#lib/utils/cheque-handoff.ts';
	import { recordReceiptMutation } from '../queries';
	import { PAYMENT_METHODS, recordPaymentSchema } from '../schemas';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import { businessDay } from '#lib/utils/business-time.ts';

	/**
	 * What the receipt is for: the token of an order, an invoice (`orderId` is its order, for the cheque hand-off), or an
	 * opening bill (never a cheque).
	 */
	type Target =
		| { kind: 'token'; orderId: string }
		| { kind: 'invoice'; invoiceId: string; orderId?: string }
		| { kind: 'opening'; openingId: string };
	type Props = {
		/** whose money it is */
		leadId: string;
		target: Target;
		/** the amount to offer, in paise (what is due) */
		suggested?: number;
		/**
		 * The customer of the order. A cheque is not money until it clears, so it is never recorded here: choosing
		 * "Cheque" closes this dialog and opens the Payments app's Record cheque sheet for this customer, order and
		 * amount. Without a customer there is no hand-off, and the method is not offered.
		 */
		customer?: { lead_id: string; name: string };
		/** Where the hand-off opens the sheet: the address the person is on, when that is the Payments app. */
		chequeAt?: string;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let {
		leadId,
		target,
		suggested,
		customer,
		chequeAt,
		open = $bindable(false),
		onOpenChange
	}: Props = $props();

	const receipt = recordReceiptMutation();
	useResetOnChange(() => open, receipt);

	const orderId = $derived(target.kind === 'opening' ? undefined : target.orderId);
	// a cheque is handed to the register for an order's customer; an opening bill never takes one
	const offersCheque = $derived(Boolean(customer && orderId));
	const methods = $derived(
		offersCheque ? PAYMENT_METHODS : PAYMENT_METHODS.filter((m) => m !== 'cheque')
	);

	function handOffCheque(amountRupees: number) {
		if (!customer || !orderId) return;
		onOpenChange(false);
		const paise = rupeesToPaise(amountRupees || 0);
		const at =
			chequeAt ?? resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'due' });
		openChequeHandoff(at, {
			customer_lead_id: customer.lead_id,
			customer_name: customer.name,
			order_id: orderId,
			amount_paise: paise > 0 ? paise : suggested
		});
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={target.kind === 'token' ? 'Record token payment' : 'Record payment'}
	description={target.kind === 'token'
		? 'The token the customer paid to hold this order.'
		: 'The balance the customer paid.'}
	submitLabel="Record payment"
	schema={recordPaymentSchema}
	initial={() => ({
		method: 'upi' as const,
		amount_rupees: suggested ? paiseToRupees(suggested) : 0,
		external_reference: '',
		notes: ''
	})}
	onSubmit={async (v) => {
		// a cheque is a register entry (handed off on the method), never a receipt
		if (v.method === 'cheque') return;
		const amount_paise = rupeesToPaise(v.amount_rupees);
		const body = {
			customer_lead_id: leadId,
			method: v.method,
			amount_paise,
			reference: v.external_reference || undefined,
			notes: v.notes || undefined,
			received_on: businessDay(new Date())
		};
		const to =
			target.kind === 'token'
				? { order_id: target.orderId }
				: {
						applications: [
							target.kind === 'invoice'
								? { target_kind: 'invoice' as const, target_id: target.invoiceId, amount_paise }
								: { target_kind: 'opening' as const, target_id: target.openingId, amount_paise }
						]
					};
		try {
			await receipt.mutateAsync({ ...body, ...to });
		} catch (e) {
			// a cheque is a register entry, not a receipt: said on the method
			throw onField(e, { cheque_payment_use_register: 'method' });
		}
	}}
	formId="payment-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<NumberInput
			label="Amount"
			name="amount_rupees"
			prefix="₹"
			min={0}
			precision={2}
			bind:value={
				() => form.values.amount_rupees || null, (v) => (form.values.amount_rupees = v ?? 0)
			}
			required
			error={form.errors.amount_rupees}
		/>
		<PaymentFields
			{methods}
			bind:method={() => form.values.method as string, (v) => (form.values.method = v as never)}
			methodHint={offersCheque
				? 'A cheque is logged in the cheque register: it is money once it clears.'
				: undefined}
			onMethodChange={(m) => {
				if (m === 'cheque') handOffCheque(form.values.amount_rupees);
			}}
			referenceLabel="Reference (UTR or transaction number)"
			bind:reference={
				() => form.values.external_reference ?? '', (v) => (form.values.external_reference = v)
			}
			methodError={form.errors.method}
			referenceError={form.errors.external_reference}
			referenceName="external_reference"
		/>
		<TextareaField
			label="Notes"
			name="notes"
			maxlength={2000}
			bind:value={() => form.values.notes ?? '', (v) => (form.values.notes = v)}
			error={form.errors.notes}
		/>
	{/snippet}
</FormDialog>
