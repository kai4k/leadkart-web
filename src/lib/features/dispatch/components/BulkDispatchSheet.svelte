<script lang="ts">
	/**
	 * Mark the ticked notes dispatched: one docket number for each (Go takes the carrier and the time from the note).
	 * Every docket is required. A note Go cannot send is skipped: it stays ticked, and the sheet stays open with the skipped
	 * notes and the dockets typed for them, so the parent closes it once none is left. A bottom sheet on a phone.
	 */
	import FormSheet from '#lib/components/form/FormSheet.svelte';
	import { TextField } from '#lib/components/form/index.ts';
	import { usePhoneShell } from '#lib/layouts/shell-bottom-slot.svelte.ts';
	import { plural } from '#lib/utils/format.ts';
	import { bulkDispatchSchema, type ConsignmentNote } from '../schemas';
	import { noteTitle } from '../view-models';

	type Props = {
		notes: readonly ConsignmentNote[];
		/** what the fields hold when the sheet (re)starts, by note id */
		dockets: Readonly<Record<string, string>>;
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** docket number by note id */
		onSubmit: (dockets: Record<string, string>) => Promise<void>;
	};
	let { notes, dockets: typed, open = $bindable(false), onOpenChange, onSubmit }: Props = $props();

	const phone = usePhoneShell();
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Mark dispatched"
	description={`Enter the docket number of ${plural(notes.length, 'consignment note', 'consignment notes')}.`}
	submitLabel="Mark dispatched"
	side={phone.current ? 'bottom' : 'right'}
	schema={bulkDispatchSchema}
	initial={() => Object.fromEntries(notes.map((n) => [n.id, typed[n.id] ?? '']))}
	closeOnSuccess={false}
	{onSubmit}
	formId="bulk-dispatch-form"
>
	{#snippet fields(form)}
		{#each notes as note (note.id)}
			<TextField
				label={`Docket number for ${noteTitle(note)}`}
				name={note.id}
				required
				maxlength={100}
				bind:value={() => String(form.values[note.id] ?? ''), (v) => (form.values[note.id] = v)}
				error={form.errors[note.id]}
			/>
		{/each}
	{/snippet}
</FormSheet>
