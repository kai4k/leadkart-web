<script lang="ts">
	/**
	 * Record a receipt on an order: the token on a quoted order (`kind="token"`, its own Go route) or the balance after
	 * delivery (`kind="full"`). Or, with `opening`, a receipt on what a customer owed before LeadKart (an opening
	 * receivable, imported): `full` on its own route, never by cheque. The amount is typed in rupees and sent in paise;
	 * `suggested` pre-fills what is due.
	 */
	import { FormDialog, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import PaymentFields from '#lib/components/form/PaymentFields.svelte';
	import { resolve } from '$app/paths';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { onField } from '#lib/api/on-field.ts';
	import { openChequeHandoff } from '#lib/utils/cheque-handoff.ts';
	import {
		recordOpeningPaymentMutation,
		recordPaymentMutation,
		recordTokenPaymentMutation
	} from '../queries';
	import { PAYMENT_METHODS, recordPaymentSchema } from '../schemas';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';

	/** What the receipt is on: an order, or an opening receivable (`kind` is `full`, and a cheque is never offered). */
	type On = { orderId: string; opening?: never } | { opening: string; orderId?: never };
	type Props = On & {
		kind: 'token' | 'full';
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
		orderId,
		opening,
		kind,
		suggested,
		customer,
		chequeAt,
		open = $bindable(false),
		onOpenChange
	}: Props = $props();

	const token = recordTokenPaymentMutation();
	const balance = recordPaymentMutation();
	const onOpening = recordOpeningPaymentMutation();
	useResetOnChange(() => open, token, balance, onOpening);

	// a cheque is handed to the register for an order's customer; an opening receivable never takes one
	const offersCheque = $derived(Boolean(customer && orderId && !opening));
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
		const body = {
			method: v.method,
			amount_paise: rupeesToPaise(v.amount_rupees),
			external_reference: v.external_reference || undefined,
			notes: v.notes || undefined
		};
		try {
			// the props hold exactly one of the two (`On`)
			const order = orderId as string;
			if (opening) await onOpening.mutateAsync({ id: opening, req: { kind: 'full', ...body } });
			else if (kind === 'token') await token.mutateAsync({ id: order, req: body });
			else await balance.mutateAsync({ id: order, req: { kind: 'full', ...body } });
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
