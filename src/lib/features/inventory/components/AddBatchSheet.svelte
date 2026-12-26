<script lang="ts">
	/**
	 * Receive a batch of a medicine. The opening stock goes in with it: Go writes the batch and its first stock-in line
	 * in one transaction, so a batch never exists half-made. The expiry is typed as printed on the pack (`09/2027`).
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { DatePicker, FormSheet, NumberInput, TextField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { addBatchMutation } from '../queries';
	import { addBatchFormSchema, type Product } from '../schemas';
	import { addBatchBody } from '../view-models';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void; product: Product };
	let { open = $bindable(false), onOpenChange, product }: Props = $props();

	const add = addBatchMutation();
	useResetOnChange(() => open, add);
	const submit = createCommandSubmit(add, () => open);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Add a batch of {product.name}"
	description="What came in, as printed on the pack. Opening stock is recorded with it."
	submitLabel="Add batch"
	schema={addBatchFormSchema}
	initial={() => ({
		batch_number: '',
		manufacture_date: '',
		expiry_month: '',
		manufacturer_name: product.manufacturer ?? '',
		manufacturing_licence_number: '',
		mrp_rupees: 0,
		purchase_rupees: 0,
		initial_quantity: undefined
	})}
	onSubmit={async (values) => {
		await submit({ productId: product.id, body: addBatchBody(values) });
	}}
	formId="batch-add-form"
	validateOn="blur"
	errorLines={{
		404: 'This medicine is no longer available to you.',
		409: 'This batch number is already in use for this medicine.'
	}}
>
	{#snippet fields(form)}
		<TextField
			label="Batch number"
			name="batch_number"
			bind:value={form.values.batch_number}
			error={form.errors.batch_number}
			maxlength={100}
			required
		/>
		<DatePicker
			label="Manufactured on"
			name="manufacture_date"
			bind:valueString={form.values.manufacture_date}
			error={form.errors.manufacture_date}
			required
		/>
		<TextField
			label="Expiry (as printed)"
			name="expiry_month"
			bind:value={form.values.expiry_month}
			error={form.errors.expiry_month}
			placeholder="09/2027"
			inputmode="numeric"
			hint="Month and year. The last day it may be sold is set by your company's expiry rule."
			maxlength={7}
			required
		/>
		<TextField
			label="Manufacturer"
			name="manufacturer_name"
			bind:value={form.values.manufacturer_name}
			error={form.errors.manufacturer_name}
			maxlength={200}
			required
		/>
		<TextField
			label="Manufacturing licence number"
			name="manufacturing_licence_number"
			bind:value={form.values.manufacturing_licence_number}
			error={form.errors.manufacturing_licence_number}
			maxlength={100}
			required
		/>
		<NumberInput
			label="MRP per pack"
			name="mrp_rupees"
			prefix="₹"
			min={0}
			precision={2}
			bind:value={() => form.values.mrp_rupees || null, (v) => (form.values.mrp_rupees = v ?? 0)}
			error={form.errors.mrp_rupees}
			required
		/>
		<NumberInput
			label="Purchase price per pack"
			name="purchase_rupees"
			prefix="₹"
			min={0}
			precision={2}
			bind:value={
				() => form.values.purchase_rupees || null, (v) => (form.values.purchase_rupees = v ?? 0)
			}
			error={form.errors.purchase_rupees}
			required
		/>
		<NumberInput
			label="Opening stock"
			name="initial_quantity"
			min={0}
			hint="Packs received. Leave blank to add the batch empty and receive stock later."
			bind:value={
				() => form.values.initial_quantity ?? null,
				(v) => (form.values.initial_quantity = v ?? undefined)
			}
			error={form.errors.initial_quantity}
		/>
	{/snippet}
</FormSheet>
