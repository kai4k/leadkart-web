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
		/** what a method means for this payment, under the picker (a cheque goes to the register) */
		methodHint?: string;
		/** the person picked a method: the form may act on it (an order hands a cheque to the cheque register) */
		onMethodChange?: (method: string) => void;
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
		methodHint,
		onMethodChange,
		methodName = 'method',
		referenceName = 'reference'
	}: Props = $props();
</script>

<Select
	label="Method"
	name={methodName}
	options={paymentMethodOptions(methods)}
	required
	hint={methodHint}
	bind:value={
		() => method,
		(v) => {
			method = v;
			onMethodChange?.(v);
		}
	}
	error={methodError}
/>
<TextField
	label={referenceLabel}
	name={referenceName}
	maxlength={100}
	bind:value={reference}
	error={referenceError}
/>
