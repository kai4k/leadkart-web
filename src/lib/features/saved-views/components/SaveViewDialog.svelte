<script lang="ts">
	/** Names a view: a new one (with whether the team sees it) or another name for one. */
	import { z } from 'zod';
	import { FormDialog, RadioGroup, RadioItem, TextField } from '#lib/components/form/index.ts';
	import type { SavedViewVisibility } from '../schemas';

	const schema = z.object({
		name: z.string().trim().min(1, 'form.required').max(60, 'form.tooLong'),
		visibility: z.enum(['private', 'team'])
	});

	let {
		open,
		name = undefined,
		kept,
		onClose,
		onSubmit
	}: {
		open: boolean;
		/** the view being renamed; absent when saving a new one */
		name?: string;
		/** what saving keeps of this list's state */
		kept: string;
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
	description={renaming ? undefined : kept}
	submitLabel={renaming ? 'Rename' : 'Save view'}
	{schema}
	initial={() => ({ name: name ?? '', visibility: 'private' as const })}
	onSubmit={async (v) => {
		await onSubmit(v.name, v.visibility);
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
			<RadioGroup
				label="Who sees it"
				name="visibility"
				orientation="horizontal"
				error={form.errors.visibility}
				bind:value={
					() => form.values.visibility ?? 'private',
					(v) => (form.values.visibility = v === 'team' ? 'team' : 'private')
				}
			>
				<RadioItem value="private" label="Only me" />
				<RadioItem value="team" label="My team" />
			</RadioGroup>
		{/if}
	{/snippet}
</FormDialog>
