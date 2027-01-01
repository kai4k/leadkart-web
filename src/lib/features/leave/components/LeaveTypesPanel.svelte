<script lang="ts">
	/**
	 * The company's leave types. A type is never deleted: it is stopped and can be restored. Changing them needs
	 * `people.configure`.
	 */
	import ActiveListSection from '#lib/components/data/ActiveListSection.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { Calendar } from '#lib/icons/index.ts';
	import { saveTypeMutation, setTypeActiveMutation, typesQuery } from '../queries';
	import { typeFormSchema, type LeaveType } from '../schemas';
	import { typeBody, typeForm, typeSummary } from '../view-models';

	const list = typesQuery();
	const save = saveTypeMutation();
	const toggle = setTypeActiveMutation();
	const canManage = $derived(session.can(P.peopleConfigure));

	/** `null` adds a type */
	let editing = $state.raw<{ type: LeaveType | null } | null>(null);
	useResetOnChange(() => editing !== null, save);
	const stopping = createDialogState<LeaveType>();

	const SWITCHES = [
		['paid', 'Paid leave'],
		['unlimited', 'No limit'],
		['half_day_allowed', 'Can be taken in half days']
	] as const;
</script>

<ActiveListSection
	title="Leave types"
	data-testid="leave-types"
	intro="The kinds of leave members can ask for."
	query={list}
	noun="leave types"
	rows={(data) => data.items.map((t) => ({ ...t, title: t.name, sub: typeSummary(t) }))}
	cut={(data) => data.has_more}
	manage={canManage}
	addLabel="Add leave type"
	onAdd={() => (editing = { type: null })}
	onToggle={(row) =>
		row.active ? stopping.show(row) : toggle.mutate({ id: row.id, active: true })}
	toggling={(row) => toggle.isPending && toggle.variables?.id === row.id}
	empty={() => ({
		icon: Calendar,
		title: 'No leave types',
		description: canManage
			? 'Add the kinds of leave the company gives.'
			: 'An administrator adds the kinds of leave.'
	})}
>
	{#snippet actions(row)}
		<Button
			size="sm"
			variant="ghost"
			aria-label="Edit {row.name}"
			onclick={() => (editing = { type: row })}
		>
			Edit
		</Button>
	{/snippet}
</ActiveListSection>

<FormDialog
	open={editing !== null}
	onOpenChange={(o) => {
		if (!o) editing = null;
	}}
	title={editing?.type ? 'Edit leave type' : 'Add a leave type'}
	submitLabel="Save"
	schema={typeFormSchema}
	initial={() => typeForm(editing?.type ?? null)}
	onSubmit={async (values) => {
		await save.mutateAsync({ id: editing?.type?.id, body: typeBody(values) });
	}}
	formId="leave-type-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="Code"
			name="code"
			maxlength={4}
			required
			bind:value={() => form.values.code ?? '', (v) => (form.values.code = v.toUpperCase())}
			error={form.errors.code}
		/>
		<TextField
			label="Name"
			name="name"
			maxlength={60}
			required
			bind:value={() => form.values.name ?? '', (v) => (form.values.name = v)}
			error={form.errors.name}
		/>
		{#each SWITCHES as [name, label] (name)}
			<Switch
				{label}
				{name}
				error={form.errors[name]}
				bind:checked={() => form.values[name] ?? false, (v) => (form.values[name] = v)}
			/>
		{/each}
		{#if !form.values.unlimited}
			<TextField
				label="Days a year"
				name="quota_days"
				inputmode="decimal"
				required
				bind:value={() => form.values.quota_days ?? '', (v) => (form.values.quota_days = v)}
				error={form.errors.quota_days}
			/>
			<TextField
				label="Days carried to the next year, at most"
				name="carry_days"
				inputmode="decimal"
				required
				bind:value={() => form.values.carry_days ?? '', (v) => (form.values.carry_days = v)}
				error={form.errors.carry_days}
			/>
		{/if}
	{/snippet}
</FormDialog>

{#if stopping.target}
	{@const target = stopping.target}
	<ReasonConfirmDialog
		bind:open={stopping.open}
		onOpenChange={stopping.onOpenChange}
		title="Stop offering {target.name}?"
		description="Nobody can ask for it any more. Its record stays and it can be restored."
		confirmLabel="Stop offering"
		variant="danger"
		askReason={false}
		messages={{
			failed: 'The leave type could not be changed. Try again.',
			forbidden: 'You may not change leave types.',
			notFound: 'This leave type is no longer listed. Refresh the page.'
		}}
		onConfirm={async () => {
			await toggle.mutateAsync({ id: target.id, active: false });
		}}
	/>
{/if}
