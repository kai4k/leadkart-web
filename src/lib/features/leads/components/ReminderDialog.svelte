<script lang="ts">
	/**
	 * Set a reminder on a lead for one member (usually the caller): a day, a time and what to say. Picking someone
	 * else searches the members Go lets the caller assign to (`crm.leads.assign`); without it the reminder is the
	 * caller's own.
	 */
	import { Alert, DescriptionList } from '#lib/components/ui/index.ts';
	import {
		Combobox,
		DatePicker,
		FormDialog,
		Select,
		TextareaField
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { ACTION, session } from '#lib/features/auth/index.ts';
	import { createMemberPicker } from '#lib/features/users/index.ts';
	import { createReminderMutation } from '../queries';
	import { createReminderSchema } from '../schemas';
	import { REMINDER_TIMES, reminderDueAt } from '../view-models';

	type Props = { leadId: string; open: boolean; onOpenChange: (open: boolean) => void };
	let { leadId, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = createReminderMutation();
	useResetOnChange(() => open, mutation);
	const picker = createMemberPicker();
	const me = $derived(session.principal?.membershipId ?? '');
	const canAssign = $derived(session.canAny(...ACTION.leadAssign));
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Set a reminder"
	description="A reminder is a nudge on this lead for one person."
	submitLabel="Set reminder"
	schema={createReminderSchema}
	initial={() => ({ assigned_to_membership_id: me, due_date: '', due_time: '10:00', notes: '' })}
	onSubmit={(v) =>
		mutation.mutateAsync({
			id: leadId,
			req: {
				assigned_to_membership_id: v.assigned_to_membership_id,
				due_at: reminderDueAt(v.due_date, v.due_time),
				notes: v.notes || undefined
			}
		})}
	formId="reminder-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		{#if canAssign}
			<Combobox
				label="Remind"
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
			<DescriptionList items={[{ label: 'Remind', value: 'Me' }]} />
		{/if}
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
		{#if picker.failed}
			<Alert variant="destructive">The search could not be completed. Try again.</Alert>
		{/if}
	{/snippet}
</FormDialog>
