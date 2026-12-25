<script lang="ts">
	/** Ask for a day's start or end to be put right: one's own, or (a manager) another member's. */
	import { DatePicker, FormDialog, TextField, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { requestCorrectionMutation } from '../queries';
	import { correctionFormSchema } from '../schemas';
	import { correctionBody, correctionWindow } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** another member's day; one's own without it */
		member?: { id: string; name: string };
		date?: string;
	};
	let { open, onOpenChange, member, date = '' }: Props = $props();

	const request = requestCorrectionMutation();
	useResetOnChange(() => open, request);
	const allowed = correctionWindow(new Date());
</script>

<FormDialog
	{open}
	{onOpenChange}
	title={member ? `Correct ${member.name}'s day` : 'Request a correction'}
	description="Give the time that should have been recorded."
	submitLabel="Send request"
	schema={correctionFormSchema}
	initial={() => ({ business_date: date, start: '', end: '', reason: '' })}
	onSubmit={async (values) => {
		await request.mutateAsync(correctionBody(values, member?.id));
	}}
	formId="correction-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<DatePicker
			label="Day"
			valueString={form.values.business_date}
			onValueStringChange={(v) => (form.values.business_date = v)}
			minValue={allowed.min}
			maxValue={allowed.max}
			required
			error={form.errors.business_date}
		/>
		<TextField
			label="Started at"
			name="start"
			type="time"
			bind:value={() => form.values.start ?? '', (v) => (form.values.start = v)}
			error={form.errors.start}
		/>
		<TextField
			label="Ended at"
			name="end"
			type="time"
			bind:value={() => form.values.end ?? '', (v) => (form.values.end = v)}
			error={form.errors.end}
		/>
		<TextareaField
			label="Why"
			name="reason"
			maxlength={500}
			required
			bind:value={() => form.values.reason ?? '', (v) => (form.values.reason = v)}
			error={form.errors.reason}
		/>
	{/snippet}
</FormDialog>
