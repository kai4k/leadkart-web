<script lang="ts">
	/** Write a day's report, or change one still in draft. Saving keeps a draft; submitting is a separate step. */
	import { DatePicker, FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createReportMutation, editReportMutation } from '../queries';
	import { reportFormSchema, type Report } from '../schemas';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** The report being changed; absent when writing a new one. */
		report?: Report;
		/** The date a new report starts on: the business day. */
		today?: string;
		onCreated?: (id: string) => void;
	};
	let { open, onOpenChange, report, today = '', onCreated }: Props = $props();

	const create = createReportMutation();
	const edit = editReportMutation();
	useResetOnChange(() => open, create, edit);
</script>

<FormDialog
	{open}
	{onOpenChange}
	title={report ? 'Edit report' : 'Write report'}
	submitLabel="Save draft"
	schema={reportFormSchema}
	initial={() => ({
		date: report?.business_date ?? today,
		notes: report?.notes ?? '',
		plan: report?.plan ?? ''
	})}
	onSubmit={async (values) => {
		if (report) await edit.mutateAsync({ id: report.id, body: values });
		else onCreated?.((await create.mutateAsync(values)).id);
	}}
	formId="daily-report-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		{#if !report}
			<DatePicker
				label="Day"
				valueString={form.values.date}
				onValueStringChange={(v) => (form.values.date = v)}
				required
				error={form.errors.date}
			/>
		{/if}
		<TextareaField
			label="What did you do?"
			name="notes"
			maxlength={4000}
			bind:value={() => form.values.notes ?? '', (v) => (form.values.notes = v)}
			error={form.errors.notes}
		/>
		<TextareaField
			label="Plan for next day"
			name="plan"
			maxlength={2000}
			bind:value={() => form.values.plan ?? '', (v) => (form.values.plan = v)}
			error={form.errors.plan}
		/>
	{/snippet}
</FormDialog>
