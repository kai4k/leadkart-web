<script lang="ts">
	/** Edits a contact still being worked. A number someone else holds is named, with the way to it. */
	import { FormSheet } from '#lib/components/form/index.ts';
	import { heldNumberOf, type NumberHolder } from '#lib/api/api-errors.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { updateContactMutation } from '../mutations';
	import { contactFormSchema, type ContactDetail } from '../schemas';
	import { contactFormValues } from '../view-models';
	import ContactFields from './ContactFields.svelte';
	import NumberHeldNote from './NumberHeldNote.svelte';

	let { open = $bindable(false), contact }: { open?: boolean; contact: ContactDetail } = $props();

	const save = updateContactMutation(() => contact.id);
	let holder = $state<NumberHolder>();
	useResetOnChange(() => open, save);
	useResetOnChange(() => open, { reset: () => (holder = undefined) });
</script>

<FormSheet
	formId="contact-edit-form"
	onOpenChange={(next) => (open = next)}
	bind:open
	title="Edit contact"
	submitLabel="Save"
	schema={contactFormSchema}
	initial={() => contactFormValues(contact)}
	says={(err) => heldNumberOf(err) !== undefined}
	onSubmit={async (values) => {
		holder = undefined;
		try {
			await save.mutateAsync(values);
		} catch (err) {
			holder = heldNumberOf(err);
			throw err;
		}
	}}
>
	{#snippet fields(form)}
		{#if holder}<NumberHeldNote {holder} />{/if}
		<ContactFields {form} />
	{/snippet}
</FormSheet>
