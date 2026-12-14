<script lang="ts">
	/**
	 * Fill what a workbook import left missing on a batch (`PATCH /inventory/batches/{batchId}`, fill-only): the sheet
	 * names the gaps and what they block, and asks only for the fields the batch has no value for. A blank one stays
	 * missing; Go never changes a value it holds.
	 */
	import { DatePicker, FormSheet, NumberInput, TextField } from '#lib/components/form/index.ts';
	import MissingFieldsTray from '#lib/components/feedback/MissingFieldsTray.svelte';
	import OpeningStockPending from './OpeningStockPending.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { fillBatchMutation } from '../queries';
	import { fillBatchFormSchema, type Batch } from '../schemas';
	import { batchAsks, batchName, fillBatchBody } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		productId: string;
		batch: Batch;
	};
	let { open = $bindable(false), onOpenChange, productId, batch }: Props = $props();

	const fill = fillBatchMutation();
	useResetOnChange(() => open, fill);
	const ask = $derived(batchAsks(batch));
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Fill in batch {batchName(batch)}"
	description="What the import left out, as printed on the pack. A field left blank stays missing."
	submitLabel="Save"
	schema={fillBatchFormSchema}
	initial={() => ({
		batch_number: '',
		expiry_month: '',
		manufacture_date: '',
		manufacturer_name: '',
		manufacturing_licence_number: '',
		mrp_rupees: undefined,
		purchase_rupees: undefined
	})}
	onSubmit={async (values) => {
		await fill.mutateAsync({ productId, batchId: batch.id, body: fillBatchBody(values) });
	}}
	formId="batch-fill-form"
	validateOn="blur"
	errorLines={{ 404: 'This batch is no longer available to you.' }}
>
	{#snippet fields(form)}
		<MissingFieldsTray kind="batch" gaps={batch.missing_fields} />
		<OpeningStockPending value={batch.opening_stock_pending} />
		{#if ask.batch_number}
			<TextField
				label="Batch number (as printed)"
				name="batch_number"
				bind:value={form.values.batch_number}
				error={form.errors.batch_number}
				hint="Until it has one, the batch is never sold or invoiced."
				maxlength={100}
			/>
		{/if}
		{#if ask.expiry}
			<TextField
				label="Expiry (as printed)"
				name="expiry_month"
				bind:value={form.values.expiry_month}
				error={form.errors.expiry_month}
				placeholder="09/2027"
				inputmode="numeric"
				hint="Month and year. Until it has one, the batch is never sold."
				maxlength={7}
			/>
		{/if}
		{#if ask.manufacture_date}
			<DatePicker
				label="Manufactured on"
				name="manufacture_date"
				bind:valueString={form.values.manufacture_date}
				error={form.errors.manufacture_date}
			/>
		{/if}
		{#if ask.manufacturer_name}
			<TextField
				label="Manufacturer"
				name="manufacturer_name"
				bind:value={form.values.manufacturer_name}
				error={form.errors.manufacturer_name}
				maxlength={200}
			/>
		{/if}
		{#if ask.manufacturing_licence_number}
			<TextField
				label="Manufacturing licence number"
				name="manufacturing_licence_number"
				bind:value={form.values.manufacturing_licence_number}
				error={form.errors.manufacturing_licence_number}
				maxlength={100}
			/>
		{/if}
		{#if ask.mrp}
			<NumberInput
				label="MRP per pack"
				name="mrp_rupees"
				prefix="₹"
				min={0}
				precision={2}
				bind:value={
					() => form.values.mrp_rupees ?? null, (v) => (form.values.mrp_rupees = v ?? undefined)
				}
				error={form.errors.mrp_rupees}
			/>
		{/if}
		{#if ask.purchase_price}
			<NumberInput
				label="Purchase price per pack"
				name="purchase_rupees"
				prefix="₹"
				min={0}
				precision={2}
				bind:value={
					() => form.values.purchase_rupees ?? null,
					(v) => (form.values.purchase_rupees = v ?? undefined)
				}
				error={form.errors.purchase_rupees}
			/>
		{/if}
	{/snippet}
</FormSheet>
