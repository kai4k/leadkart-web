<script lang="ts">
	/**
	 * Log a reminder sent to the customer about an invoice. The reminder itself is sent outside (a WhatsApp click-to-chat
	 * link with the text prefilled, a call, a visit): this records that it happened, so the next person knows.
	 */
	import { FormDialog, Select, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { logReminderMutation } from '../queries';
	import { reminderFormSchema, REMINDER_CHANNELS } from '../schemas';

	type Props = {
		invoiceId: string;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { invoiceId, open = $bindable(false), onOpenChange }: Props = $props();

	const remind = logReminderMutation();
	useResetOnChange(() => open, remind);

	const LABELS: Record<(typeof REMINDER_CHANNELS)[number], string> = {
		whatsapp: 'WhatsApp',
		call: 'Phone call',
		email: 'Email',
		visit: 'Visit',
		other: 'Other'
	};
	const options = REMINDER_CHANNELS.map((value) => ({ value, label: LABELS[value] }));
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Log a reminder"
	description="Record how the customer was reminded, so the next person does not chase them twice."
	submitLabel="Log reminder"
	schema={reminderFormSchema}
	initial={() => ({ channel: 'whatsapp' as const, note: '' })}
	onSubmit={async (v) => {
		await remind.mutateAsync({
			id: invoiceId,
			req: { channel: v.channel, note: v.note || undefined }
		});
	}}
	formId="reminder-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="How"
			name="channel"
			bind:value={form.values.channel as string}
			{options}
			required
			error={form.errors.channel}
		/>
		<TextareaField
			label="Note"
			name="note"
			maxlength={500}
			bind:value={() => form.values.note ?? '', (v) => (form.values.note = v)}
			error={form.errors.note}
		/>
	{/snippet}
</FormDialog>
