<script lang="ts">
	/**
	 * Move a follow-up to another time (W3 lists 4, Task 4): a day and a time on the business clock, and a note.
	 * The quick picks fill the two for the common ones ("In 1 hour", "Tomorrow 10:00", "Next Monday 10:00"). A time
	 * that has passed is shown on the time field (422 `due_in_past`); a follow-up that was done or cancelled meanwhile
	 * says so above the form (409 `reminder_not_pending`) and the worklist re-reads.
	 */
	import { Button } from '#lib/components/ui/index.ts';
	import { DatePicker, FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { reminderDueAt } from '../../view-models';
	import { rescheduleReminderMutation } from '../../queries';
	import { rescheduleReminderSchema } from '../../schemas';
	import ReminderTimeField from '../../components/ReminderTimeField.svelte';
	import { fromDate, toCalendarDate } from '@internationalized/date';
	import { BUSINESS_ZONE } from '#lib/utils/business-time.ts';
	import { quickPicks, tomorrowPick } from '../reschedule';
	import type { FollowUpRowVm } from '../view-models';

	type Props = {
		reminder: FollowUpRowVm;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { reminder, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = rescheduleReminderMutation();
	useResetOnChange(() => open, mutation);
	// the form opens on tomorrow at ten: the most common move
	const tomorrow = () => tomorrowPick(toCalendarDate(fromDate(new Date(), BUSINESS_ZONE)));
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Reschedule"
	description={`Move the follow-up with ${reminder.leadName} to another time.`}
	submitLabel="Reschedule"
	schema={rescheduleReminderSchema}
	initial={() => ({
		due_date: tomorrow().date,
		due_time: tomorrow().time,
		notes: reminder.notes ?? ''
	})}
	onSubmit={(v) =>
		mutation.mutateAsync({
			id: reminder.id,
			leadId: reminder.leadId,
			req: {
				due_at: reminderDueAt(v.due_date, v.due_time),
				// an absent note keeps the old one; a changed one (even an emptied one) replaces it
				...((v.notes ?? '') !== (reminder.notes ?? '') ? { notes: v.notes ?? '' } : {})
			}
		})}
	formId="reschedule-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<div class="flex flex-wrap gap-2" role="group" aria-label="Quick picks">
			{#each quickPicks(new Date()) as pick (pick.id)}
				<Button
					type="button"
					variant="secondary"
					size="sm"
					onclick={() => {
						form.values.due_date = pick.date;
						form.values.due_time = pick.time;
					}}
				>
					{pick.label}
				</Button>
			{/each}
		</div>
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<DatePicker
				label="New due day"
				valueString={form.values.due_date}
				onValueStringChange={(v) => (form.values.due_date = v)}
				required
				error={form.errors.due_date}
			/>
			<ReminderTimeField
				label="New due time"
				bind:value={form.values.due_time}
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
