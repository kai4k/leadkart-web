<script lang="ts">
	/**
	 * One year's holiday calendar. A holiday is never deleted: it is removed with a reason and can be restored.
	 * Changing it needs `people.configure`.
	 */
	import ActiveListSection from '#lib/components/data/ActiveListSection.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { DatePicker, FormDialog, Select, TextField } from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { Calendar } from '#lib/icons/index.ts';
	import { currentYear, formatDate } from '#lib/utils/format.ts';
	import {
		addHolidayMutation,
		deactivateHolidayMutation,
		holidaysQuery,
		reactivateHolidayMutation,
		renameHolidayMutation
	} from '../queries';
	import { holidayFormSchema, renameFormSchema, type Holiday } from '../schemas';

	const thisYear = currentYear();
	const years = [thisYear - 1, thisYear, thisYear + 1].map((y) => ({
		value: String(y),
		label: String(y)
	}));
	let year = $state(String(thisYear));

	const list = holidaysQuery(() => Number(year));
	const add = addHolidayMutation();
	const rename = renameHolidayMutation();
	const remove = deactivateHolidayMutation();
	const restore = reactivateHolidayMutation();
	const canManage = $derived(session.can(P.peopleConfigure));

	let adding = $state(false);
	let renaming = $state<Holiday | null>(null);
	useResetOnChange(() => adding, add);
	useResetOnChange(() => renaming !== null, rename);
	const removing = createDialogState<Holiday>();
	const KINDS = [
		{ value: 'public', label: 'Public' },
		{ value: 'optional', label: 'Optional' }
	];
</script>

<div class="stack">
	<Select label="Year" bind:value={year} options={years} />

	<ActiveListSection
		title="Holidays"
		data-testid="holidays"
		intro="Days the company is closed. An optional holiday is one a member may choose to take."
		query={list}
		noun="holidays"
		rows={(data) =>
			data.items.map((h) => ({
				...h,
				title: h.name,
				sub: `${formatDate(h.on_date)} · ${h.kind === 'public' ? 'Public' : 'Optional'}`
			}))}
		cut={(data) => data.has_more}
		manage={canManage}
		addLabel="Add holiday"
		onAdd={() => (adding = true)}
		onToggle={(row) => (row.active ? removing.show(row) : restore.mutate({ id: row.id }))}
		toggling={(row) => restore.isPending && restore.variables?.id === row.id}
		empty={() => ({
			icon: Calendar,
			title: `No holidays in ${year}`,
			description: canManage
				? 'Add the days the company is closed.'
				: 'An administrator adds the days the company is closed.'
		})}
	>
		{#snippet actions(row)}
			<Button
				size="sm"
				variant="ghost"
				aria-label="Rename {row.name}"
				onclick={() => (renaming = row)}
			>
				Rename
			</Button>
		{/snippet}
	</ActiveListSection>
</div>

<FormDialog
	open={adding}
	onOpenChange={(o) => (adding = o)}
	title="Add a holiday"
	submitLabel="Add holiday"
	schema={holidayFormSchema}
	initial={() => ({ on_date: '', name: '', kind: 'public' as const })}
	onSubmit={async (body) => {
		await add.mutateAsync(body);
		year = body.on_date.slice(0, 4);
	}}
	formId="holiday-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<DatePicker
			label="Date"
			valueString={form.values.on_date}
			onValueStringChange={(v) => (form.values.on_date = v)}
			required
			error={form.errors.on_date}
		/>
		<TextField
			label="Name"
			name="name"
			maxlength={120}
			required
			bind:value={() => form.values.name ?? '', (v) => (form.values.name = v)}
			error={form.errors.name}
		/>
		<Select
			label="Kind"
			name="kind"
			bind:value={
				() => form.values.kind ?? 'public', (v) => (form.values.kind = v as 'public' | 'optional')
			}
			options={KINDS}
			error={form.errors.kind}
		/>
	{/snippet}
</FormDialog>

<FormDialog
	open={renaming !== null}
	onOpenChange={(o) => {
		if (!o) renaming = null;
	}}
	title="Rename holiday"
	submitLabel="Save name"
	schema={renameFormSchema}
	initial={() => ({ name: renaming?.name ?? '' })}
	onSubmit={async ({ name }) => {
		if (renaming) await rename.mutateAsync({ id: renaming.id, name });
	}}
	formId="holiday-rename-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="Name"
			name="name"
			maxlength={120}
			required
			bind:value={() => form.values.name ?? '', (v) => (form.values.name = v)}
			error={form.errors.name}
		/>
	{/snippet}
</FormDialog>

{#if removing.target}
	{@const target = removing.target}
	<ReasonConfirmDialog
		bind:open={removing.open}
		onOpenChange={removing.onOpenChange}
		title="Remove {target.name}?"
		description="It stops counting as a holiday. It stays on record and can be restored."
		confirmLabel="Remove"
		variant="danger"
		messages={{
			failed: 'The holiday could not be removed. Try again.',
			forbidden: 'You may not change holidays.',
			notFound: 'This holiday is no longer listed. Refresh the page.'
		}}
		onConfirm={async (reason) => {
			await remove.mutateAsync({ id: target.id, reason });
		}}
	/>
{/if}
