<script lang="ts">
	/** The buyer is asked again, so the lead counts as fresh from today. */
	import { FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { reverifyListingMutation } from '../mutations';
	import { reverifySchema, type CatalogueDetail } from '../schemas';
	import { consentQuestion } from '../view-models';

	let { open = $bindable(false), lead }: { open?: boolean; lead: CatalogueDetail } = $props();

	const save = reverifyListingMutation(() => lead.id);
	useResetOnChange(() => open, save);
</script>

<FormDialog
	formId="listing-reverify-form"
	onOpenChange={(next) => (open = next)}
	bind:open
	title="Re-verify lead"
	submitLabel="Re-verify"
	schema={reverifySchema}
	initial={() => ({ consent_given: false as unknown as true, notes: '' })}
	onSubmit={async (values) => {
		const notes = values.notes.trim();
		await save.mutateAsync({ consent_given: values.consent_given, ...(notes ? { notes } : {}) });
	}}
>
	{#snippet fields(form)}
		<Switch
			label={consentQuestion(lead.sale_limit)}
			hint="Turn on only if the buyer said yes."
			bind:checked={form.values.consent_given}
			error={form.errors.consent_given}
		/>
		<TextareaField
			label="Notes"
			name="notes"
			bind:value={form.values.notes}
			error={form.errors.notes}
			maxlength={2000}
		/>
	{/snippet}
</FormDialog>
