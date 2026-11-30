<script lang="ts">
	/**
	 * Record a receipt on an order: the token on a quoted order (`kind="token"`, its own Go route) or the balance after
	 * delivery (`kind="full"`). The amount is typed in rupees and sent in paise; `suggested` pre-fills what is due.
	 */
	import {
		FormDialog,
		NumberInput,
		PaymentFields,
		TextareaField
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { recordPaymentMutation, recordTokenPaymentMutation } from '../queries';
	import { PAYMENT_METHODS, recordPaymentSchema } from '../schemas';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';

	type Props = {
		orderId: string;
		kind: 'token' | 'full';
		/** the amount to offer, in paise (what is due) */
		suggested?: number;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { orderId, kind, suggested, open = $bindable(false), onOpenChange }: Props = $props();

	const token = recordTokenPaymentMutation();
	const balance = recordPaymentMutation();
	useResetOnChange(() => open, token, balance);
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
		if (kind === 'token') await token.mutateAsync({ id: orderId, req: body });
		else await balance.mutateAsync({ id: orderId, req: { kind: 'full', ...body } });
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
			methods={PAYMENT_METHODS}
			bind:method={() => form.values.method as string, (v) => (form.values.method = v as never)}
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
