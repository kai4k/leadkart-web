<script lang="ts">
	/**
	 * Move an invoice's due date. Only the CURRENT date moves (the one printed on the invoice never does); Go keeps who
	 * moved it, when and why. The date is typed or picked and travels as `YYYY-MM-DD`; a reason is required.
	 */
	import { DatePicker, FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { changeDueDateMutation } from '../queries';
	import { dueDateFormSchema } from '../schemas';

	type Props = {
		invoiceId: string;
		/** the date it is due now, `YYYY-MM-DD` */
		dueOn: string;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { invoiceId, dueOn, open = $bindable(false), onOpenChange }: Props = $props();

	const change = changeDueDateMutation();
	useResetOnChange(() => open, change);
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Change the due date"
	description="The date printed on the invoice stays as it is. This moves the date the customer is chased from."
	submitLabel="Move due date"
	schema={dueDateFormSchema}
	initial={() => ({ due_on: dueOn, reason: '' })}
	onSubmit={async (v) => {
		await change.mutateAsync({ id: invoiceId, req: { due_on: v.due_on, reason: v.reason } });
	}}
	formId="due-date-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<DatePicker
			label="New due date"
			required
			valueString={form.values.due_on ?? ''}
			onValueStringChange={(v) => (form.values.due_on = v)}
			error={form.errors.due_on}
		/>
		<TextareaField
			label="Why"
			name="reason"
			required
			maxlength={500}
			bind:value={() => form.values.reason ?? '', (v) => (form.values.reason = v)}
			error={form.errors.reason}
		/>
	{/snippet}
</FormDialog>
