<script lang="ts">
	/**
	 * Hand a lead to another member. The picker lists only people Go would accept (`GET /users/search` is narrowed to
	 * eligible members, ADR 0076 W5); a target that stopped being eligible is still a 422 the form shows.
	 */
	import { Alert } from '#lib/components/ui/index.ts';
	import { Combobox, FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createMemberPicker } from '#lib/features/users/index.ts';
	import { reassignLeadMutation } from '../queries';
	import { reassignLeadSchema } from '../schemas';

	type Props = { leadId: string; open: boolean; onOpenChange: (open: boolean) => void };
	let { leadId, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = reassignLeadMutation();
	useResetOnChange(() => open, mutation);
	const picker = createMemberPicker();
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Reassign lead"
	description="Hand this lead, with its pending reminders and open tasks, to another team member. The change is recorded in the lead's history."
	submitLabel="Reassign"
	schema={reassignLeadSchema}
	initial={() => ({ assignee_membership_id: '', reason: '' })}
	onSubmit={(values) => mutation.mutateAsync({ id: leadId, req: values })}
	formId="reassign-lead-form"
	validateOn="blur"
	errorLines={{ 422: 'Pick someone in your team who can take this lead.' }}
>
	{#snippet fields(form)}
		<Combobox
			label="New owner"
			name="assignee_membership_id"
			placeholder="Type a name"
			options={picker.options}
			value={form.values.assignee_membership_id}
			onValueChange={(v) => {
				form.values.assignee_membership_id = v;
				form.validateField('assignee_membership_id');
			}}
			onInput={(q) => picker.setQuery(q)}
			loading={picker.loading}
			emptyState={picker.emptyState}
			required
			error={form.errors.assignee_membership_id}
			hint="Only people you can assign leads to are listed."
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
