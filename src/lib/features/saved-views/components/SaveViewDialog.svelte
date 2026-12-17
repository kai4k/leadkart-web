<script lang="ts">
	/**
	 * Names a new view of the list (or a copy of one): who sees it, only the caller or their team. What it stores is the
	 * menu's (`toSavedPayload`): the list's URL filters, its member filters, sort and layout; never a typed name or phone.
	 */
	import { FormDialog, RadioGroup, RadioItem, TextField } from '#lib/components/form/index.ts';
	import { saveViewFormSchema, type SaveViewForm } from '../schemas';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** sends the named view; the dialog closes when it resolves */
		onSave: (values: SaveViewForm) => Promise<unknown>;
	};
	let { open = $bindable(false), onOpenChange, onSave }: Props = $props();
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Save view"
	description="Keeps this list's filters, sort and layout under a name. A name or phone typed into the search is not kept."
	submitLabel="Save view"
	schema={saveViewFormSchema}
	initial={() => ({ name: '', visibility: 'private' as const })}
	onSubmit={onSave}
	formId="save-view-form"
	validateOn="blur"
>
	{#snippet fields(form)}
		<TextField
			label="Name"
			name="name"
			required
			bind:value={form.values.name}
			error={form.errors.name}
		/>
		<RadioGroup
			label="Who sees it"
			name="visibility"
			value={form.values.visibility}
			onValueChange={(v) => (form.values.visibility = v as SaveViewForm['visibility'])}
			error={form.errors.visibility}
		>
			<RadioItem value="private" label="Only me" />
			<RadioItem value="team" label="My team" hint="They can open it; only you can change it." />
		</RadioGroup>
	{/snippet}
</FormDialog>
