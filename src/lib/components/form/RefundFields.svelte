<script lang="ts">
	/**
	 * How money is paid back: the method (a cheque included: it is only a record of how it was paid), its reference and
	 * the day it was paid. The fields a refund shares wherever it is asked (a receipt's, an order's, and the refund inside
	 * a cancel, under its own `prefix`); the amount stays with the form.
	 */
	import { RefundInstruction } from '#lib/api/generated/contract/orders.ts';
	import { DatePicker } from '#lib/components/form/index.ts';
	import PaymentFields from '#lib/components/form/PaymentFields.svelte';

	type Props = {
		method: string;
		reference: string;
		/** the day it was paid back (a receipt's `refunded_on`, an order's `paid_on`, the cancel's `refund.refunded_on`) */
		refundedOn?: string;
		/** a field's name inside a form that holds more than one refund (`refund.`) */
		prefix?: string;
		errors?: Record<string, string | undefined>;
	};
	let {
		method = $bindable(),
		reference = $bindable(),
		refundedOn = $bindable(),
		prefix = '',
		errors = {}
	}: Props = $props();

	// the methods Go takes for money paid back (`RefundInstruction`, the same set as an advance's refund)
	const methods = RefundInstruction.shape.method.options;
</script>

<PaymentFields
	{methods}
	bind:method
	bind:reference
	methodName={`${prefix}method`}
	referenceName={`${prefix}reference`}
	referenceLabel="Reference (UTR or cheque number)"
	methodError={errors[`${prefix}method`]}
	referenceError={errors[`${prefix}reference`]}
/>
{#if refundedOn !== undefined}
	<DatePicker
		label="Refunded on"
		name={`${prefix}refunded_on`}
		required
		valueString={refundedOn}
		onValueStringChange={(v) => (refundedOn = v)}
		error={errors[`${prefix}refunded_on`]}
	/>
{/if}
