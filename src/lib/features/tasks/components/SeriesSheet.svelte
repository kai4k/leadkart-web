<script lang="ts">
	/** A new recurring task: what, who, and on which days. */
	import CheckboxGroup from '#lib/components/form/CheckboxGroup.svelte';
	import {
		Combobox,
		DatePicker,
		FormSheet,
		NumberInput,
		RadioGroup,
		RadioItem,
		Select,
		TextareaField,
		TextField
	} from '#lib/components/form/index.ts';
	import { DescriptionList } from '#lib/components/ui/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { TIME_SLOTS } from '#lib/utils/business-time.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { createMemberPicker } from '#lib/features/users/index.ts';
	import { createTaskSeriesMutation } from '../queries';
	import { seriesSchema } from '../schemas';
	import { PRIORITY_LABEL, seriesRequest, taskOptions, TYPE_LABEL, WEEKDAYS } from '../view-models';
	import ReviewFields from './ReviewFields.svelte';

	type Props = { open: boolean; onOpenChange: (open: boolean) => void };
	let { open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = createTaskSeriesMutation();
	useResetOnChange(() => open, mutation);
	const submit = createCommandSubmit(mutation, () => open);
	const picker = createMemberPicker('task');
	const me = $derived(session.principal?.membershipId ?? '');
	const canPick = $derived(session.canAny(...ACTION.taskReassign));
	const weekdayOptions = WEEKDAYS.map((label, day) => ({ id: String(day), label }));
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="New recurring task"
	description="A task is added on each day it repeats."
	submitLabel="Add recurring task"
	schema={seriesSchema}
	initial={() => ({
		title: '',
		description: '',
		type: 'manual' as const,
		priority: 'medium' as const,
		assigned_to_membership_id: me,
		review_required: false,
		reviewer_membership_id: '',
		kind: 'daily' as const,
		weekdays: [] as string[],
		month_day: null as number | null,
		due_time: '18:00',
		starts_on: '',
		ends_on: ''
	})}
	onSubmit={(values) => submit(seriesRequest(values))}
	formId="new-series-form"
	validateOn="blur"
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
		<RadioGroup label="Repeats" bind:value={form.values.kind} orientation="horizontal">
			<RadioItem value="daily" label="Daily" />
			<RadioItem value="weekly" label="Weekly" />
			<RadioItem value="monthly" label="Monthly" />
		</RadioGroup>
		{#if form.values.kind === 'weekly'}
			<CheckboxGroup
				label="On"
				options={weekdayOptions}
				bind:value={form.values.weekdays}
				error={form.errors.weekdays}
			/>
		{:else if form.values.kind === 'monthly'}
			<NumberInput
				label="Day of the month"
				min={1}
				max={31}
				hint="29 to 31 mean the last day in shorter months"
				bind:value={form.values.month_day}
				error={form.errors.month_day}
				required
			/>
		{/if}
		<Select
			label="Due at"
			bind:value={form.values.due_time}
			options={TIME_SLOTS}
			error={form.errors.due_time}
			required
		/>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<DatePicker
				label="Starts"
				valueString={form.values.starts_on}
				onValueStringChange={(v) => (form.values.starts_on = v)}
				required
				error={form.errors.starts_on}
			/>
			<DatePicker
				label="Ends (optional)"
				valueString={form.values.ends_on}
				onValueStringChange={(v) => (form.values.ends_on = v)}
				error={form.errors.ends_on}
			/>
		</div>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<Select
				label="Type"
				bind:value={form.values.type}
				options={taskOptions({ manual: TYPE_LABEL.manual, custom: TYPE_LABEL.custom })}
			/>
			<Select
				label="Priority"
				bind:value={form.values.priority}
				options={taskOptions(PRIORITY_LABEL)}
			/>
		</div>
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
	{/snippet}
</FormSheet>
