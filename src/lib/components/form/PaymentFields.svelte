<script lang="ts">
	/**
	 * PaymentFields: how a payment was made (the method) and the bank's or the cheque's reference for it. The group every
	 * payment form shares, the money a customer pays on an order and the money paid to a supplier; the amount, the date
	 * and the rest stay with the form, which lays the fields out (they are siblings, not a wrapper).
	 */
	import { paymentMethodOptions } from '#lib/utils/payment-method.ts';
	import Select from './Select.svelte';
	import TextField from './TextField.svelte';

	type Props = {
		/** the methods this payment may be made by, in the order shown */
		methods: readonly string[];
		method: string;
		reference: string;
		methodError?: string | null;
		referenceError?: string | null;
		/** what the reference is called for this payment */
		referenceLabel?: string;
		methodName?: string;
		referenceName?: string;
	};
	let {
		methods,
		method = $bindable(),
		reference = $bindable(),
		methodError,
		referenceError,
		referenceLabel = 'Reference (UTR, cheque number)',
		methodName = 'method',
		referenceName = 'reference'
	}: Props = $props();
</script>

<Select
	label="Method"
	name={methodName}
	options={paymentMethodOptions(methods)}
	required
	bind:value={() => method, (v) => (method = v)}
	error={methodError}
/>
<TextField
	label={referenceLabel}
	name={referenceName}
	maxlength={100}
	bind:value={reference}
	error={referenceError}
/>
