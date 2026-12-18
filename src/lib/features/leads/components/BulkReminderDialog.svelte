<script lang="ts">
	/**
	 * Add one follow-up to each ticked lead, for the lead's own owner (Go picks it). The same day, time and note go to
	 * every lead; a lead that is lost or won takes none and stays ticked.
	 */
	import { DatePicker, FormDialog, Select, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { plural } from '#lib/utils/format.ts';
	import { bulkReminderMutation } from '../queries';
	import { bulkReminderSchema, type BulkChangeResult } from '../schemas';
	import { REMINDER_TIMES, reminderDueAt } from '../view-models';

	type Props = {
		ids: readonly string[];
		open: boolean;
		onOpenChange: (open: boolean) => void;
		onDone: (result: BulkChangeResult) => void;
	};
	let { ids, open = $bindable(false), onOpenChange, onDone }: Props = $props();

	const mutation = bulkReminderMutation();
	useResetOnChange(() => open, mutation);
	// Go requires the command id here: it keeps one call from adding a reminder twice
	let commandId = $state(crypto.randomUUID());
	$effect(() => {
		if (open) commandId = crypto.randomUUID();
	});
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Add follow-up"
	description={`Remind the owner of each of ${plural(ids.length, 'lead', 'leads')} on one day.`}
	submitLabel="Add follow-up"
	schema={bulkReminderSchema}
	initial={() => ({ due_date: '', due_time: '10:00', notes: '' })}
	onSubmit={async (v) => {
		onDone(
			await mutation.mutateAsync({
				req: {
					lead_ids: [...ids],
					due_at: reminderDueAt(v.due_date, v.due_time),
					notes: v.notes || undefined
				},
				commandId
			})
		);
	}}
	formId="bulk-reminder-form"
	validateOn="blur"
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
			<Select
				label="Time"
				name="due_time"
				bind:value={form.values.due_time}
				options={REMINDER_TIMES}
				required
				error={form.errors.due_time}
			/>
		</div>
		<TextareaField
			label="Note (optional)"
			name="notes"
			maxlength={500}
			bind:value={() => form.values.notes ?? '', (v) => (form.values.notes = v)}
			error={form.errors.notes}
		/>
	{/snippet}
</FormDialog>
