<script lang="ts">
	/**
	 * The company's drug schedule classes: what a product's drug schedule is picked from. A class is never deleted:
	 * products carry it, so it is deactivated (and reactivated) with a reason. Reading needs `company_settings.read`;
	 * adding, renaming and switching need `company_settings.tax.manage` (Go asks a reason for each).
	 */
	import ActiveListSection from '#lib/components/data/ActiveListSection.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { FormDialog, Select, TextareaField, TextField } from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { Tag } from '#lib/icons/index.ts';
	import {
		addScheduleClassMutation,
		allScheduleClassesQuery,
		renameScheduleClassMutation,
		setScheduleClassActiveMutation
	} from '../queries';
	import { PRESCRIPTION_SCHEDULES, scheduleClassFormSchema, type ScheduleClass } from '../schemas';

	const classes = allScheduleClassesQuery();
	const add = addScheduleClassMutation();
	const rename = renameScheduleClassMutation();
	const toggle = setScheduleClassActiveMutation();
	const canManage = $derived(session.can(P.companySettingsTaxManage));

	// the one dialog: a new class, or the class being edited
	let editing = $state<ScheduleClass | 'new' | null>(null);
	const open = $derived(editing !== null);
	const renaming = $derived(editing === 'new' ? null : editing);
	useResetOnChange(() => open, add, rename);
	const switching = createDialogState<ScheduleClass>();
</script>

<ActiveListSection
	title="Drug schedules"
	data-testid="drug-schedules"
	intro="A product's drug schedule is picked from these. A schedule is deactivated, never removed."
	query={classes}
	noun="drug schedules"
	rows={(list) =>
		list.items.map((c) => ({
			...c,
			title: c.label,
			sub: PRESCRIPTION_SCHEDULES.find((s) => s.value === c.prescription_schedule)?.label ?? ''
		}))}
	manage={canManage}
	addLabel="Add schedule"
	onAdd={() => (editing = 'new')}
	onToggle={(row) => switching.show(row)}
	empty={() => ({
		icon: Tag,
		title: 'No drug schedule yet',
		description: canManage
			? 'Add the schedules your products are sold under.'
			: 'An administrator adds the schedules your products are sold under.'
	})}
>
	{#snippet actions(row)}
		<Button size="sm" variant="ghost" aria-label="Edit {row.label}" onclick={() => (editing = row)}>
			Edit
		</Button>
	{/snippet}
</ActiveListSection>

<FormDialog
	{open}
	onOpenChange={(o) => {
		if (!o) editing = null;
	}}
	title={renaming ? `Edit ${renaming.label}` : 'Add a drug schedule'}
	description={renaming
		? 'Products that carry it show the new name. The reason goes on the record.'
		: 'For example Schedule H1. The reason goes on the record.'}
	submitLabel={renaming ? 'Save' : 'Add schedule'}
	schema={scheduleClassFormSchema}
	initial={() => ({
		label: renaming?.label ?? '',
		prescription_schedule: renaming?.prescription_schedule ?? '',
		reason: ''
	})}
	onSubmit={async (body) => {
		if (renaming) await rename.mutateAsync({ id: renaming.id, body });
		else await add.mutateAsync({ body });
	}}
	formId="drug-schedule-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="Name"
			name="label"
			maxlength={40}
			required
			bind:value={() => form.values.label ?? '', (v) => (form.values.label = v)}
			error={form.errors.label}
		/>
		<Select
			label="Prescription schedule"
			name="prescription_schedule"
			hint="The schedule in law that this class stands for."
			options={PRESCRIPTION_SCHEDULES}
			bind:value={
				() => form.values.prescription_schedule ?? '',
				(v) => (form.values.prescription_schedule = v)
			}
			error={form.errors.prescription_schedule}
		/>
		<TextareaField
			label="Reason"
			name="reason"
			singleLine
			rows={2}
			maxlength={500}
			required
			bind:value={() => form.values.reason ?? '', (v) => (form.values.reason = v)}
			error={form.errors.reason}
		/>
	{/snippet}
</FormDialog>

{#if switching.target}
	{@const target = switching.target}
	<ReasonConfirmDialog
		bind:open={switching.open}
		onOpenChange={switching.onOpenChange}
		title="{target.active ? 'Deactivate' : 'Reactivate'} {target.label}?"
		description={target.active
			? 'A product cannot be given this schedule any more. Products that already carry it keep it.'
			: 'Products can be given this schedule again.'}
		confirmLabel={target.active ? 'Deactivate' : 'Reactivate'}
		variant={target.active ? 'danger' : 'default'}
		messages={{
			failed: 'The drug schedule could not be changed. Try again.',
			forbidden: 'You may not change drug schedules.',
			notFound: 'This drug schedule is no longer listed. Refresh the page.',
			conflict: 'An active drug schedule already has this name. Rename one of them first.'
		}}
		onConfirm={async (reason) => {
			await toggle.mutateAsync({ id: target.id, active: !target.active, reason });
		}}
	/>
{/if}
