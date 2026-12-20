<script lang="ts">
	/** Names a view: a new one (with whether the team sees it) or another name for one. */
	import { z } from 'zod';
	import { FormDialog, TextField } from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import type { SavedViewVisibility } from '../schemas';

	const schema = z.object({
		name: z.string().trim().min(1, 'Name the view').max(60, 'At most 60 characters'),
		team: z.boolean()
	});

	let {
		open,
		name = undefined,
		onClose,
		onSubmit
	}: {
		open: boolean;
		/** the view being renamed; absent when saving a new one */
		name?: string;
		onClose: () => void;
		onSubmit: (name: string, visibility: SavedViewVisibility) => Promise<void>;
	} = $props();

	const renaming = $derived(name !== undefined);
</script>

<FormDialog
	{open}
	onOpenChange={(o) => {
		if (!o) onClose();
	}}
	title={renaming ? 'Rename view' : 'Save this view'}
	description={renaming
		? undefined
		: 'Keeps the filters, sort and layout. Search text is never saved.'}
	submitLabel={renaming ? 'Rename' : 'Save view'}
	{schema}
	initial={() => ({ name: name ?? '', team: false })}
	onSubmit={async (v) => {
		await onSubmit(v.name, v.team ? 'team' : 'private');
		onClose();
	}}
	formId="saved-view-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="View name"
			name="name"
			maxlength={60}
			required
			bind:value={() => form.values.name ?? '', (v) => (form.values.name = v)}
			error={form.errors.name}
		/>
		{#if !renaming}
			<Switch
				label="Share with the team"
				bind:checked={() => form.values.team ?? false, (v) => (form.values.team = v)}
			/>
		{/if}
	{/snippet}
</FormDialog>
