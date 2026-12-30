<script lang="ts">
	/** Adds one contact, unverified. A number someone else holds is named, with the way to it. */
	import { FormSheet } from '#lib/components/form/index.ts';
	import { heldNumberOf, type NumberHolder } from '#lib/api/api-errors.ts';
	import { toast } from '#lib/components/ui/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createContactMutation } from '../mutations';
	import { contactFormSchema } from '../schemas';
	import { contactFormValues } from '../view-models';
	import ContactFields from './ContactFields.svelte';
	import NumberHeldNote from './NumberHeldNote.svelte';

	let { open = $bindable(false), onAdded }: { open?: boolean; onAdded: (id: string) => void } =
		$props();

	const save = createContactMutation();
	let holder = $state<NumberHolder>();
	useResetOnChange(() => open, save);
	useResetOnChange(() => open, { reset: () => (holder = undefined) });
</script>

<FormSheet
	formId="contact-add-form"
	onOpenChange={(next) => (open = next)}
	bind:open
	title="Add contact"
	submitLabel="Add contact"
	schema={contactFormSchema}
	initial={() => contactFormValues()}
	says={(err) => heldNumberOf(err) !== undefined}
	onSubmit={async (values) => {
		holder = undefined;
		try {
			const added = await save.mutateAsync(values);
			if (!added) return;
			if ('warnings' in added && added.warnings?.includes('previously_rejected'))
				toast.warning('Contact added. This number was rejected before.');
			onAdded(added.id);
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
