<script lang="ts">
	/** Ask for leave, seeing its cost before sending. */
	import { DatePicker, FormDialog, Select, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { applyLeaveMutation } from '../queries';
	import { applyFormSchema, type LeaveType } from '../schemas';
	import { applyBody } from '../view-models';
	import LeavePreview from './LeavePreview.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		types: readonly LeaveType[];
	};
	let { open, onOpenChange, types }: Props = $props();

	const apply = applyLeaveMutation();
	useResetOnChange(() => open, apply);
	const options = $derived(
		types.filter((t) => t.active).map((t) => ({ value: t.id, label: t.name }))
	);
</script>

<FormDialog
	{open}
	{onOpenChange}
	title="Apply for leave"
	submitLabel="Send request"
	schema={applyFormSchema}
	initial={() => ({
		leave_type_id: '',
		from_date: '',
		to_date: '',
		from_half: 'full' as const,
		to_half: 'full' as const,
		reason: ''
	})}
	onSubmit={async (values) => {
		await apply.mutateAsync(applyBody(values));
	}}
	formId="leave-apply-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<Select
			label="Type"
			name="leave_type_id"
			placeholder="Choose a type"
			required
			bind:value={() => form.values.leave_type_id ?? '', (v) => (form.values.leave_type_id = v)}
			{options}
			error={form.errors.leave_type_id}
		/>
		<DatePicker
			label="From"
			valueString={form.values.from_date}
			onValueStringChange={(v) => {
				form.values.from_date = v;
				if (!form.values.to_date || form.values.to_date < v) form.values.to_date = v;
			}}
			required
			error={form.errors.from_date}
		/>
		<Select
			label="First day"
			name="from_half"
			error={form.errors.from_half}
			bind:value={
				() => form.values.from_half ?? 'full',
				(v) => (form.values.from_half = v as 'full' | 'second_half')
			}
			options={[
				{ value: 'full', label: 'Whole day' },
				{ value: 'second_half', label: 'Afternoon only' }
			]}
		/>
		<DatePicker
			label="To"
			valueString={form.values.to_date}
			onValueStringChange={(v) => (form.values.to_date = v)}
			required
			error={form.errors.to_date}
		/>
		<Select
			label="Last day"
			name="to_half"
			error={form.errors.to_half}
			bind:value={
				() => form.values.to_half ?? 'full',
				(v) => (form.values.to_half = v as 'full' | 'first_half')
			}
			options={[
				{ value: 'full', label: 'Whole day' },
				{ value: 'first_half', label: 'Morning only' }
			]}
		/>
		<TextareaField
			label="Why"
			name="reason"
			maxlength={500}
			bind:value={() => form.values.reason ?? '', (v) => (form.values.reason = v)}
			error={form.errors.reason}
		/>
		<LeavePreview values={form.values} />
	{/snippet}
</FormDialog>
