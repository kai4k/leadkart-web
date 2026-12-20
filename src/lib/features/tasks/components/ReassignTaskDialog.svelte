<script lang="ts">
	/** Move an open task to another member; a target Go refuses is a 422 the form shows. */
	import { Alert } from '#lib/components/ui/index.ts';
	import { Combobox, FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createMemberPicker } from '#lib/features/users/index.ts';
	import { reassignTaskMutation } from '../queries';
	import { reassignTaskSchema } from '../schemas';

	type Props = { taskId: string; open: boolean; onOpenChange: (open: boolean) => void };
	let { taskId, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = reassignTaskMutation();
	useResetOnChange(() => open, mutation);
	const submit = createCommandSubmit(mutation);
	const picker = createMemberPicker('task');
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Reassign task"
	description="Hand this task to another team member. Its history keeps the trail."
	submitLabel="Reassign"
	schema={reassignTaskSchema}
	initial={() => ({ new_assignee_membership_id: '', reason: '' })}
	onSubmit={(values) =>
		submit({
			id: taskId,
			new_assignee_membership_id: values.new_assignee_membership_id,
			reason: values.reason || undefined
		})}
	formId="reassign-task-form"
	validateOn="blur"
	errorLines={{ 422: 'Pick someone in your team who can take this task.' }}
>
	{#snippet fields(form)}
		<Combobox
			label="New assignee"
			name="new_assignee_membership_id"
			placeholder="Type a name"
			options={picker.options}
			value={form.values.new_assignee_membership_id}
			onValueChange={(v) => {
				form.values.new_assignee_membership_id = v;
				form.validateField('new_assignee_membership_id');
			}}
			onInput={(q) => picker.setQuery(q)}
			loading={picker.loading}
			emptyState={picker.emptyState}
			required
			error={form.errors.new_assignee_membership_id}
		/>
		<TextareaField
			label="Reason (optional)"
			name="reason"
			maxlength={500}
			bind:value={() => form.values.reason ?? '', (v) => (form.values.reason = v)}
			error={form.errors.reason}
		/>
		{#if picker.failed}
			<Alert variant="destructive">The search could not be completed. Try again.</Alert>
		{/if}
	{/snippet}
</FormDialog>
