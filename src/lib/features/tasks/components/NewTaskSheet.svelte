<script lang="ts">
	/**
	 * A new task: what, who and when (a day and a time on the business clock). Picking someone else searches the members
	 * Go lets this person hand work to (`tasks.work_items.reassign`); without it the task is the caller's own.
	 */
	import { Alert, DescriptionList } from '#lib/components/ui/index.ts';
	import {
		Combobox,
		DatePicker,
		FormSheet,
		Select,
		TextareaField,
		TextField
	} from '#lib/components/form/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { TIME_SLOTS } from '#lib/utils/business-time.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { createMemberPicker } from '#lib/features/users/index.ts';
	import { createTaskMutation } from '../queries';
	import { createTaskSchema } from '../schemas';
	import { createTaskRequest, PRIORITY_LABEL, taskOptions, TYPE_LABEL } from '../view-models';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = createTaskMutation();
	useResetOnChange(() => open, mutation);
	const submit = createCommandSubmit(mutation);
	const picker = createMemberPicker('task');
	const me = $derived(session.principal?.membershipId ?? '');
	const canPick = $derived(session.canAny(...ACTION.taskReassign));
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="New task"
	description="A piece of work for one person, with a day and time it is due."
	submitLabel="Add task"
	schema={createTaskSchema}
	initial={() => ({
		title: '',
		description: '',
		type: 'manual' as const,
		priority: 'medium' as const,
		assigned_to_membership_id: me,
		due_date: '',
		due_time: '10:00'
	})}
	onSubmit={(values) => submit(createTaskRequest(values))}
	formId="new-task-form"
	validateOn="blur"
	errorLines={{ 422: 'Go could not give this task to that person. Pick someone else.' }}
>
	{#snippet fields(form)}
		<TextField
			label="Title"
			name="title"
			maxlength={200}
			bind:value={form.values.title}
			error={form.errors.title}
			required
		/>
		{#if canPick}
			<Combobox
				label="Assignee"
				name="assigned_to_membership_id"
				placeholder="Type a name"
				options={picker.options}
				value={form.values.assigned_to_membership_id}
				selectedLabel={form.values.assigned_to_membership_id === me ? 'Me' : undefined}
				onValueChange={(v) => (form.values.assigned_to_membership_id = v)}
				onInput={(q) => picker.setQuery(q)}
				loading={picker.loading}
				emptyState={picker.emptyState}
				required
				error={form.errors.assigned_to_membership_id}
			/>
		{:else}
			<DescriptionList items={[{ label: 'Assignee', value: 'Me' }]} />
		{/if}
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<DatePicker
				label="Due day"
				valueString={form.values.due_date}
				onValueStringChange={(v) => (form.values.due_date = v)}
				required
				error={form.errors.due_date}
			/>
			<Select
				label="Time"
				name="due_time"
				bind:value={form.values.due_time}
				options={TIME_SLOTS}
				error={form.errors.due_time}
				required
			/>
		</div>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<Select label="Type" bind:value={form.values.type} options={taskOptions(TYPE_LABEL)} />
			<Select
				label="Priority"
				bind:value={form.values.priority}
				options={taskOptions(PRIORITY_LABEL)}
			/>
		</div>
		<TextareaField
			label="Details (optional)"
			name="description"
			maxlength={4000}
			bind:value={() => form.values.description ?? '', (v) => (form.values.description = v)}
			error={form.errors.description}
		/>
		{#if picker.failed}
			<Alert variant="destructive">The search could not be completed. Try again.</Alert>
		{/if}
	{/snippet}
</FormSheet>
