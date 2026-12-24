<script lang="ts">
	/** Mark a lead lost: the reason from Go's list, and words (required when the reason is Other). */
	import FormDialog from '#lib/components/form/FormDialog.svelte';
	import { Select, TextareaField } from '#lib/components/form/index.ts';
	import { loseLeadMutation } from '../queries';
	import { loseLeadSchema } from '../schemas';
	import { LOST_REASON_LABEL } from '../view-models';

	type Props = {
		leadId: string;
		name: string;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { leadId, name, open = $bindable(false), onOpenChange }: Props = $props();

	const lose = loseLeadMutation();
	const options = Object.entries(LOST_REASON_LABEL).map(([value, label]) => ({ value, label }));
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={`Mark ${name} as lost`}
	description="The lead leaves the pipeline. It stays on record and can be reopened."
	submitLabel="Mark lost"
	submitVariant="destructive"
	schema={loseLeadSchema}
	initial={() => ({ reason_code: '', reason: '' })}
	onSubmit={(v) => lose.mutateAsync({ id: leadId, req: v })}
	errorLines={{
		403: 'You cannot change this lead.',
		404: 'This lead is no longer available to you.'
	}}
	formId="lose-lead-form"
>
	{#snippet fields(form)}
		<Select
			label="Reason"
			name="reason_code"
			bind:value={form.values.reason_code}
			{options}
			placeholder="Choose a reason"
			required
			error={form.errors.reason_code}
		/>
		<TextareaField
			label="Details"
			name="reason"
			maxlength={500}
			required={form.values.reason_code === 'other'}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormDialog>
