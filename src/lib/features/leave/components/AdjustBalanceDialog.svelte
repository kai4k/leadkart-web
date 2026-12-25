<script lang="ts">
	/** Add days to, or take them from, a member's balance in one type and leave year, saying why. */
	import { FormDialog, Select, TextField, TextareaField } from '#lib/components/form/index.ts';
	import { adjustBalanceMutation } from '../queries';
	import { adjustFormSchema, type LeaveType } from '../schemas';

	type Props = {
		member: { id: string; name: string };
		types: readonly LeaveType[];
		year: number;
		onClose: () => void;
	};
	let { member, types, year, onClose }: Props = $props();

	const adjust = adjustBalanceMutation();
	const options = $derived(
		types.filter((t) => t.active && !t.unlimited).map((t) => ({ value: t.id, label: t.name }))
	);
</script>

<FormDialog
	open
	onOpenChange={(o) => {
		if (!o) onClose();
	}}
	title="Adjust {member.name}'s balance"
	description="Leave year {year}. A minus takes days away."
	submitLabel="Save adjustment"
	schema={adjustFormSchema}
	initial={() => ({ leave_type_id: '', days: '', reason: '' })}
	onSubmit={async (v) => {
		await adjust.mutateAsync({
			membership_id: member.id,
			leave_type_id: v.leave_type_id,
			year,
			half_days: Number(v.days) * 2,
			reason: v.reason.trim()
		});
	}}
	formId="leave-adjust-form"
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
		<TextField
			label="Days"
			name="days"
			required
			bind:value={() => form.values.days ?? '', (v) => (form.values.days = v)}
			error={form.errors.days}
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
