<script lang="ts">
	/** A tier's default sale limit and base price, for the leads published from now on. */
	import { FormDialog, NumberInput, TextareaField, TextField } from '#lib/components/form/index.ts';
	import { setTierMutation } from '../mutations';
	import { editTierSchema, type Tier } from '../schemas';
	import { editTierBody, editTierValues, TIER_NOTE, tierRow } from '../view-models';

	let { tier, open, onClose }: { tier: Tier; open: boolean; onClose: () => void } = $props();

	const save = setTierMutation(() => tier.code);
</script>

<FormDialog
	formId="tier-edit-form"
	{open}
	onOpenChange={(next) => {
		if (!next) onClose();
	}}
	title={`Edit ${tierRow(tier).name} tier`}
	description={TIER_NOTE}
	submitLabel="Save"
	schema={editTierSchema}
	initial={() => editTierValues(tier)}
	onSubmit={async (values) => {
		await save.mutateAsync(editTierBody(values));
	}}
>
	{#snippet fields(form)}
		<NumberInput
			label="Sale limit"
			name="default_sale_limit"
			bind:value={form.values.default_sale_limit}
			min={1}
			max={50}
			hint="How many companies may buy a lead of this tier."
			error={form.errors.default_sale_limit}
			required
		/>
		<TextField
			label="Price (₹)"
			name="base_price"
			inputmode="decimal"
			bind:value={form.values.base_price}
			error={form.errors.base_price}
			required
		/>
		<TextareaField
			label="Reason"
			name="reason"
			bind:value={form.values.reason}
			error={form.errors.reason}
			maxlength={500}
			required
		/>
	{/snippet}
</FormDialog>
