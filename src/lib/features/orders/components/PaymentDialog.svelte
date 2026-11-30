<script lang="ts">
	/**
	 * Record a receipt on an order: the token on a quoted order (`kind="token"`, its own Go route) or the balance after
	 * delivery (`kind="full"`). The amount is typed in rupees and sent in paise; `suggested` pre-fills what is due.
	 */
	import {
		FormDialog,
		NumberInput,
		Select,
		TextareaField,
		TextField
	} from '#lib/components/form/index.ts';
	import { resolve } from '$app/paths';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { onField } from '#lib/api/on-field.ts';
	import { openChequeHandoff } from '#lib/utils/cheque-handoff.ts';
	import { recordPaymentMutation, recordTokenPaymentMutation } from '../queries';
	import { recordPaymentSchema } from '../schemas';
	import { PAYMENT_METHOD_OPTIONS } from '../view-models';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';

	type Props = {
		orderId: string;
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
		kind,
		suggested,
		customer,
		chequeAt,
		open = $bindable(false),
		onOpenChange
	}: Props = $props();

	const token = recordTokenPaymentMutation();
	const balance = recordPaymentMutation();
	useResetOnChange(() => open, token, balance);

	const methods = $derived(
		customer ? PAYMENT_METHOD_OPTIONS : PAYMENT_METHOD_OPTIONS.filter((m) => m.value !== 'cheque')
	);

	function handOffCheque(amountRupees: number) {
		if (!customer) return;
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
			if (kind === 'token') await token.mutateAsync({ id: orderId, req: body });
			else await balance.mutateAsync({ id: orderId, req: { kind: 'full', ...body } });
		} catch (e) {
			// a cheque is a register entry, not a receipt: said on the method
			throw onField(e, { cheque_payment_use_register: 'method' });
		}
	}}
	formId="payment-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Method"
			name="method"
			bind:value={form.values.method as string}
			options={methods}
			onchange={(e) => {
				if (e.currentTarget.value === 'cheque') handOffCheque(form.values.amount_rupees);
			}}
			hint={customer
				? 'A cheque is logged in the cheque register: it is money once it clears.'
				: undefined}
			required
			error={form.errors.method}
		/>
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
		<TextField
			label="Reference (UTR or transaction number)"
			name="external_reference"
			maxlength={100}
			bind:value={
				() => form.values.external_reference ?? '', (v) => (form.values.external_reference = v)
			}
			error={form.errors.external_reference}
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
