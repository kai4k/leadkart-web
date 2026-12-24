<script lang="ts">
	/** Add a note to a lead. Go has no edit or delete for one. */
	import { FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { addNoteMutation } from '../queries';
	import { addNoteSchema } from '../schemas';

	type Props = { leadId: string; open: boolean; onOpenChange: (open: boolean) => void };
	let { leadId, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = addNoteMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Add note"
	description="A note stays on the lead; it cannot be edited or removed."
	submitLabel="Add note"
	schema={addNoteSchema}
	initial={() => ({ body: '' })}
	onSubmit={(values) => mutation.mutateAsync({ id: leadId, req: values })}
	formId="add-note-form"
>
	{#snippet fields(form)}
		<TextareaField
			label="Note"
			name="body"
			required
			maxlength={2000}
			bind:value={form.values.body as string}
			error={form.errors.body}
		/>
	{/snippet}
</FormDialog>
