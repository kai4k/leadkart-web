<script lang="ts">
	/** Changes what a lead sells as. Only what was changed is sent, with why. */
	import { FormSheet, TextareaField } from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { editListingMutation } from '../mutations';
	import { editListingSchema, type CatalogueDetail, type Tier } from '../schemas';
	import { editListingBody, editListingValues } from '../view-models';
	import TierTermsFields from './TierTermsFields.svelte';

	let {
		open = $bindable(false),
		lead,
		tiers
	}: { open?: boolean; lead: CatalogueDetail; tiers: readonly Tier[] } = $props();

	const save = editListingMutation(() => lead.id);
	useResetOnChange(() => open, save);
</script>

<FormSheet
	formId="listing-edit-form"
	onOpenChange={(next) => (open = next)}
	bind:open
	title="Edit listing"
	submitLabel="Save"
	schema={editListingSchema}
	initial={() => editListingValues(lead)}
	onSubmit={async (values) => {
		await save.mutateAsync(editListingBody(values, lead));
	}}
>
	{#snippet fields(form)}
		<TierTermsFields {form} {tiers} />
		<Switch
			label="GST verified"
			bind:checked={form.values.gst_verified}
			error={form.errors.gst_verified}
		/>
		<TextareaField
			label="Public note"
			name="public_note"
			bind:value={form.values.public_note}
			hint="Companies see this before they buy."
			error={form.errors.public_note}
			maxlength={500}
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
</FormSheet>
