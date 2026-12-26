<script lang="ts">
	/**
	 * Correct what was typed wrong on a batch, before its first use (`POST /inventory/batches/{batchId}/corrections`):
	 * the sheet starts from what the batch holds and sends only what changed, with the reason. A member it has no value
	 * for is not asked here (the fill sheet does that).
	 */
	import { DatePicker, FormSheet, NumberInput, TextField } from '#lib/components/form/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { correctBatchMutation } from '../queries';
	import { correctBatchFormSchema, refusingBlanked, type Batch } from '../schemas';
	import { batchCorrectionBody, batchCorrectionInitial, batchName } from '../view-models';
	import CorrectionReason from './CorrectionReason.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		productId: string;
		batch: Batch;
	};
	let { open = $bindable(false), onOpenChange, productId, batch }: Props = $props();

	const correct = correctBatchMutation();
	const submit = createCommandSubmit(correct, () => open);
	useResetOnChange(() => open, correct);
	const printed = $derived(batchCorrectionInitial(batch));
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Correct batch {batchName(batch)}"
	description="For a typing mistake, before the batch is used. What you do not change stays as it is."
	submitLabel="Save correction"
	schema={refusingBlanked(correctBatchFormSchema, () => printed)}
	initial={() => printed}
	onSubmit={async (values) => {
		await submit({ productId, batchId: batch.id, body: batchCorrectionBody(printed, values) });
	}}
	formId="batch-correct-form"
	validateOn="blur"
	errorLines={{ 404: 'This batch is no longer available to you.' }}
>
	{#snippet fields(form)}
		{#if printed.batch_number}
			<TextField
				label="Batch number (as printed)"
				name="batch_number"
				bind:value={form.values.batch_number}
				error={form.errors.batch_number}
				maxlength={100}
			/>
		{/if}
		{#if printed.expiry_month}
			<TextField
				label="Expiry (as printed)"
				name="expiry_month"
				bind:value={form.values.expiry_month}
				error={form.errors.expiry_month}
				inputmode="numeric"
				hint="Month and year."
				maxlength={7}
			/>
		{/if}
		{#if printed.manufacture_date}
			<DatePicker
				label="Manufactured on"
				name="manufacture_date"
				bind:valueString={form.values.manufacture_date}
				error={form.errors.manufacture_date}
			/>
		{/if}
		{#if printed.manufacturer_name}
			<TextField
				label="Manufacturer"
				name="manufacturer_name"
				bind:value={form.values.manufacturer_name}
				error={form.errors.manufacturer_name}
				maxlength={200}
			/>
		{/if}
		{#if printed.manufacturing_licence_number}
			<TextField
				label="Manufacturing licence number"
				name="manufacturing_licence_number"
				bind:value={form.values.manufacturing_licence_number}
				error={form.errors.manufacturing_licence_number}
				maxlength={100}
			/>
		{/if}
		{#if printed.mrp_rupees !== undefined}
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
		<CorrectionReason bind:value={form.values.reason} error={form.errors.reason} />
	{/snippet}
</FormSheet>
