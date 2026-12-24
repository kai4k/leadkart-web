<script lang="ts">
	/** The discount a lead earns for each company already holding it, and its ceiling. */
	import { FormDialog, TextareaField, TextField } from '#lib/components/form/index.ts';
	import { setDiscountRuleMutation } from '../mutations';
	import { editDiscountSchema, type DiscountRule } from '../schemas';
	import { DISCOUNT_NOTE, editDiscountBody, editDiscountValues } from '../view-models';

	let { rule, open, onClose }: { rule: DiscountRule; open: boolean; onClose: () => void } =
		$props();

	const save = setDiscountRuleMutation();
</script>

<FormDialog
	formId="discount-edit-form"
	{open}
	onOpenChange={(next) => {
		if (!next) onClose();
	}}
	title="Edit volume discount"
	description={DISCOUNT_NOTE}
	submitLabel="Save"
	schema={editDiscountSchema}
	initial={() => editDiscountValues(rule)}
	onSubmit={async (values) => {
		await save.mutateAsync(editDiscountBody(values));
	}}
>
	{#snippet fields(form)}
		<TextField
			label="Off per holder (%)"
			name="per_share"
			inputmode="decimal"
			bind:value={form.values.per_share}
			error={form.errors.per_share}
			required
		/>
		<TextField
			label="At most (%)"
			name="cap"
			inputmode="decimal"
			bind:value={form.values.cap}
			error={form.errors.cap}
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
