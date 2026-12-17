<script lang="ts">
	/**
	 * Pay a supplier, bill by bill. The amount is put against the bills it settles; what is not put against a bill waits
	 * on account. Go warns when cash paid to one supplier in a day passes ₹10,000 (section 40A(3)): the payment is
	 * recorded and the warning shown, because the money has already moved.
	 */
	import { onField } from '#lib/api/on-field.ts';
	import OpenBillsSettlement from '#lib/components/form/OpenBillsSettlement.svelte';
	import { openBillsQuery, settlementRefusal } from '#lib/features/credit/index.ts';
	import { DatePicker, FormSheet, NumberInput } from '#lib/components/form/index.ts';
	import PaymentFields from '#lib/components/form/PaymentFields.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createCommandIds } from '#lib/utils/command-id.ts';
	import { recordPaymentMutation } from '../queries';
	import { PAYMENT_METHODS, paymentFormSchema, type PurchaseBillDto } from '../schemas';
	import { paymentFormInitial, toPaymentBody } from '../view-models';
	import SupplierSelect from './SupplierSelect.svelte';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** pay this supplier (a supplier's own "Pay") */
		supplierId?: string;
		/** pay this bill (a bill's own "Pay"): its outstanding is the starting amount */
		bill?: PurchaseBillDto;
		onCreated?: (id: string, warnings: readonly string[]) => void;
	};
	let { open = $bindable(false), onOpenChange, supplierId, bill, onCreated }: Props = $props();

	const record = recordPaymentMutation();
	useResetOnChange(() => open, record);
	// one id per submit: a press sent again after a lost answer records the payment once, a changed form is a new one
	const ids = createCommandIds();

	let supplier = $state('');
	$effect(() => {
		if (open) supplier = bill?.supplier_id ?? supplierId ?? '';
	});
	const owing = openBillsQuery('supplier', () => supplier);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Pay supplier"
	description="Record a payment you made and the bills it settles."
	submitLabel="Record payment"
	schema={paymentFormSchema}
	initial={() => ({
		...paymentFormInitial(bill?.supplier_id ?? supplierId ?? ''),
		amount_rupees: bill ? paiseToRupees(bill.outstanding_paise) : 0,
		applications: bill
			? [
					{
						id: bill.id,
						kind: 'bill' as const,
						amount_rupees: paiseToRupees(bill.outstanding_paise)
					}
				]
			: []
	})}
	onSubmit={async (v) => {
		try {
			const req = toPaymentBody(v);
			const made = await record.mutateAsync({ req, commandId: ids.idFor(req) });
			ids.settled();
			if (made) onCreated?.(made.id, made.warnings ?? []);
		} catch (e) {
			// Go names a refused line by its place in what was sent: said on the line of the form it came from
			throw onField(settlementRefusal(e, v.applications, 'applications'), {
				date_in_future: 'paid_on'
			});
		}
	}}
	formId="supplier-payment-form"
	validateOn="blur"
	errorLines={{
		409: 'This payment cannot be recorded: a bill may already be settled, or more is put against it than it owes.',
		404: 'That supplier or bill was not found.'
	}}
>
	{#snippet fields(form)}
		<SupplierSelect
			value={form.values.supplier_id}
			onChange={(id) => {
				supplier = id;
				form.values.supplier_id = id;
				form.values.applications = [];
			}}
			disabled={Boolean(bill ?? supplierId)}
			error={form.errors.supplier_id}
		/>
		<div class="grid grid-cols-2 gap-3">
			<NumberInput
				label="Amount paid"
				name="amount_rupees"
				prefix="₹"
				precision={2}
				min={0}
				required
				bind:value={
					() => form.values.amount_rupees || null, (v) => (form.values.amount_rupees = v ?? 0)
				}
				error={form.errors.amount_rupees}
			/>
			<PaymentFields
				methods={PAYMENT_METHODS}
				bind:method={
					() => form.values.method, (v) => (form.values.method = v as typeof form.values.method)
				}
				bind:reference={form.values.reference}
				methodError={form.errors.method}
				referenceError={form.errors.reference}
			/>
			<DatePicker
				label="Paid on"
				required
				bind:valueString={form.values.paid_on}
				error={form.errors.paid_on}
			/>
		</div>
		{#if form.values.supplier_id}
			<OpenBillsSettlement
				{owing}
				bind:lines={form.values.applications}
				amountPaise={rupeesToPaise(form.values.amount_rupees)}
				name="applications"
				errors={form.errors}
				emptyText="No bill is owing to this supplier. The payment will wait on account."
			/>
		{/if}
	{/snippet}
</FormSheet>
