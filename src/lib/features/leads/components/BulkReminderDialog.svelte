<script lang="ts">
	/**
	 * Add one follow-up to each ticked lead, for the lead's own owner (Go picks it). The same day, time and note go to
	 * every lead; a lead that is lost or won takes none and stays ticked.
	 */
	import { DatePicker, TextareaField } from '#lib/components/form/index.ts';
	import type { CommandIds } from '#lib/utils/command-ids.ts';
	import { plural } from '#lib/utils/format.ts';
	import { bulkReminderMutation } from '../queries';
	import { bulkReminderSchema, type BulkChangeResult } from '../schemas';
	import { reminderDueAt } from '../view-models';
	import BulkChangeDialog from './BulkChangeDialog.svelte';
	import ReminderTimeField from './ReminderTimeField.svelte';

	type Props = {
		ids: readonly string[];
		commandIds: CommandIds;
		open: boolean;
		onOpenChange: (open: boolean) => void;
		onDone: (result: BulkChangeResult) => void;
	};
	let { ids, commandIds, open = $bindable(false), onOpenChange, onDone }: Props = $props();

	const mutation = bulkReminderMutation();
</script>

<BulkChangeDialog
	bind:open
	{onOpenChange}
	{onDone}
	{ids}
	{commandIds}
	{mutation}
	title="Add follow-up"
	description={`Remind the owner of each of ${plural(ids.length, 'lead', 'leads')} on one day.`}
	submitLabel="Add follow-up"
	schema={bulkReminderSchema}
	initial={() => ({ due_date: '', due_time: '10:00', notes: '' })}
	request={(v, leadIds) => ({
		lead_ids: [...leadIds],
		due_at: reminderDueAt(v.due_date, v.due_time),
		notes: v.notes || undefined
	})}
	formId="bulk-reminder-form"
>
	{#snippet fields(form)}
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<DatePicker
				label="Day"
				valueString={form.values.due_date}
				onValueStringChange={(v) => (form.values.due_date = v)}
				required
				error={form.errors.due_date}
			/>
			<ReminderTimeField bind:value={form.values.due_time} error={form.errors.due_time} />
		</div>
		<TextareaField
			label="Note (optional)"
			name="notes"
			maxlength={500}
			bind:value={() => form.values.notes ?? '', (v) => (form.values.notes = v)}
			error={form.errors.notes}
		/>
	{/snippet}
</BulkChangeDialog>
