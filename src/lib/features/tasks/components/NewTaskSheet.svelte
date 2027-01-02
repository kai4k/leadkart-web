<script lang="ts">
	/**
	 * A new task: what, who and when (a day and a time on the business clock). Picking someone else searches the members
	 * Go lets this person give work to: themself, their reports and colleagues, and with
	 * `tasks.work_items.assign_outside_team` anyone.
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
	import ReviewFields from './ReviewFields.svelte';
	import {
		createTaskRequest,
		mayRemind,
		PRIORITY_LABEL,
		REMIND_OPTIONS,
		taskOptions,
		TYPE_LABEL,
		TASK_REFUSED
	} from '../view-models';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = createTaskMutation();
	useResetOnChange(() => open, mutation);
	const submit = createCommandSubmit(mutation, () => open);
	const picker = createMemberPicker('task');
	const me = $derived(session.principal?.membershipId ?? '');
	const canPick = $derived(session.canAny(...ACTION.taskGive));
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
		due_time: '10:00',
		review_required: false,
		reviewer_membership_id: '',
		remind_before_minutes: '0' as const
	})}
	onSubmit={(values) => submit(createTaskRequest(values))}
	formId="new-task-form"
	validateOn="blur"
	errorLines={{ 422: TASK_REFUSED }}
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
		{#if mayRemind(form.values.type)}
			<Select
				label="Remind me"
				bind:value={form.values.remind_before_minutes}
				options={REMIND_OPTIONS}
			/>
		{/if}
		<ReviewFields
			bind:required={form.values.review_required}
			bind:reviewer={form.values.reviewer_membership_id}
			{canPick}
		/>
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
