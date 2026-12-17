<script lang="ts">
	/**
	 * Receive money from a customer, always as a receipt (`POST /orders/receipts`): the token on a quoted order
	 * (`kind="token"`: the receipt carries the order and is its token once the order takes it), or money set against
	 * what is owed (`kind="full"`: an invoice, or with `opening` what the customer owed before LeadKart). The amount is
	 * typed in rupees and sent in paise; `suggested` is what is due, pre-filled, and the most the receipt is set against
	 * the bill: what is over stays on the customer's account.
	 */
	import { FormDialog, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import PaymentFields from '#lib/components/form/PaymentFields.svelte';
	import { resolve } from '$app/paths';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { onField } from '#lib/api/on-field.ts';
	import { openChequeHandoff } from '#lib/utils/cheque-handoff.ts';
	import { recordReceiptMutation, type RecordReceiptBody } from '#lib/features/credit/index.ts';
	import { createCommandIds } from '#lib/utils/command-id.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { PAYMENT_METHODS, recordPaymentSchema } from '../schemas';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';

	/** What the receipt is on: an order, or an opening receivable (`kind` is `full`, and a cheque is never offered). */
	type On = { orderId: string; opening?: never } | { opening: string; orderId?: never };
	type Props = On & {
		kind: 'token' | 'full';
		/** the invoice a balance is set against (an order's own invoice) */
		invoiceId?: string | null;
		/** the amount to offer, in paise (what is due) */
		suggested?: number;
		/**
		 * The customer the money is from. A cheque is not money until it clears, so it is never recorded here: choosing
		 * "Cheque" closes this dialog and opens the Payments app's Record cheque sheet for this customer, order and
		 * amount.
		 */
		customer: { lead_id: string; name: string };
		/** Where the hand-off opens the sheet: the address the person is on, when that is the Payments app. */
		chequeAt?: string;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let {
		orderId,
		opening,
		invoiceId,
		kind,
		suggested,
		customer,
		chequeAt,
		open = $bindable(false),
		onOpenChange
	}: Props = $props();

	const receipt = recordReceiptMutation();
	useResetOnChange(() => open, receipt);
	// one id per submit: a press sent again after a lost answer records the receipt once, a changed amount is a new one
	const ids = createCommandIds();

	// a cheque is handed to the register for an order's customer; an opening receivable never takes one
	const offersCheque = $derived(Boolean(orderId && !opening));
	const methods = $derived(
		offersCheque ? PAYMENT_METHODS : PAYMENT_METHODS.filter((m) => m !== 'cheque')
	);

	function handOffCheque(amountRupees: number) {
		if (!orderId) return;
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
	title={kind === 'token' ? 'Record token payment' : 'Record payment'}
	description={kind === 'token'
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
		const paise = rupeesToPaise(v.amount_rupees);
		// the bill the receipt is set against, up to what it owes: what is over stays on account (an advance)
		const bill = opening
			? ({ target_kind: 'opening', target_id: opening } as const)
			: kind === 'full' && invoiceId
				? ({ target_kind: 'invoice', target_id: invoiceId } as const)
				: undefined;
		const applied = bill && suggested ? Math.min(paise, suggested) : 0;
		const req: RecordReceiptBody = {
			customer_lead_id: customer.lead_id,
			amount_paise: paise,
			// a cheque is handed off before this runs; Go refuses it here (`cheque_payment_use_register`)
			method: v.method as RecordReceiptBody['method'],
			reference: v.external_reference || undefined,
			notes: v.notes || undefined,
			received_on: businessDay(new Date()),
			...(kind === 'token' && orderId ? { order_id: orderId } : {}),
			...(bill && applied > 0 ? { applications: [{ ...bill, amount_paise: applied }] } : {})
		};
		try {
			await receipt.mutateAsync({ req, commandId: ids.idFor(req) });
			ids.settled();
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
