<script lang="ts">
	/** Rejects a contact with a reason code and the words behind it. */
	import { FormDialog, Select, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { rejectContactMutation } from '../mutations';
	import { rejectContactSchema, type RejectBody } from '../schemas';
	import { REJECT_REASON_LABEL } from '../view-models';

	let { open = $bindable(false), id }: { open?: boolean; id: string } = $props();

	const save = rejectContactMutation(() => id);
	useResetOnChange(() => open, save);
</script>

<FormDialog
	formId="contact-reject-form"
	onOpenChange={(next) => (open = next)}
	bind:open
	title="Reject contact"
	submitLabel="Reject"
	submitVariant="destructive"
	schema={rejectContactSchema}
	initial={() => ({ reason_code: '' as RejectBody['reason_code'], reason: '' })}
	onSubmit={async (values) => {
		await save.mutateAsync(values);
	}}
>
	{#snippet fields(form)}
		<Select
			label="Why"
			name="reason_code"
			bind:value={form.values.reason_code}
			placeholder="Pick a reason"
			options={Object.entries(REJECT_REASON_LABEL).map(([value, label]) => ({ value, label }))}
			error={form.errors.reason_code}
			required
		/>
		<TextareaField
			label="Details"
			name="reason"
			bind:value={form.values.reason}
			error={form.errors.reason}
			maxlength={500}
			required
		/>
	{/snippet}
</FormDialog>
