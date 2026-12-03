<script lang="ts">
	/**
	 * Put the money a payment holds on account against bills of the same supplier that came later (Tally's "Agst Ref from
	 * On Account"). Every bill still owing is listed with what to put against it; "Settle oldest first" fills them from
	 * the money on account. Go checks the sum against what the payment holds (`exceeds_on_account`) and each bill against
	 * what it owes (`exceeds_outstanding`); a held bill takes none. Either refusal is a code with no line: said under the
	 * bills, or on the bill put beyond what it owes.
	 */
	import { onField } from '#lib/api/on-field.ts';
	import { FormSheet } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees } from '#lib/utils/money.ts';
	import { allocatePaymentMutation, owingBillsQuery } from '../queries';
	import { allocateFormSchema, type SupplierPayment } from '../schemas';
	import { toAllocateBody } from '../view-models';
	import PaymentAllocations from './PaymentAllocations.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		payment: SupplierPayment;
	};
	let { open = $bindable(false), onOpenChange, payment }: Props = $props();

	const allocate = allocatePaymentMutation();
	useResetOnChange(() => open, allocate);
	const owing = owingBillsQuery(
		() => payment.supplier_id,
		() => open
	);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Use money on account"
	description={`${payment.number} holds ${formatMoney(payment.on_account_paise)} on account. Put it against bills of ${payment.supplier_name}.`}
	submitLabel="Apply to bills"
	schema={allocateFormSchema}
	initial={() => ({ allocations: [] })}
	onSubmit={async (v) => {
		try {
			await allocate.mutateAsync({ id: payment.id, body: toAllocateBody(v) });
			// the answer rewrites the payment this sheet was opened on, which the form reads as a new opening: it is closed here
			onOpenChange(false);
		} catch (e) {
			// Go answers both with a code and no line (409): said under the bills
			throw onField(e, { exceeds_on_account: 'allocations', exceeds_outstanding: 'allocations' });
		}
	}}
	formId="payment-allocate-form"
	validateOn="blur"
	errorLines={{
		409: 'This cannot be applied: a bill may be settled already, held for review, or more is put against it than it owes.',
		404: 'That payment or bill was not found.'
	}}
>
	{#snippet fields(form)}
		<PaymentAllocations
			{owing}
			bind:allocations={form.values.allocations}
			amountRupees={paiseToRupees(payment.on_account_paise)}
			errors={form.errors}
		/>
	{/snippet}
</FormSheet>
