<script lang="ts">
	/**
	 * Correct a held row's cells and land it again: one field per workbook column of its kind (`ROW_FIELDS`), each with
	 * the editor of its input kind (`ROW_EDITORS`, a keyed table of snippets): a date picked or typed, a choice or Yes / No
	 * chosen from the workbook's own words, the rest typed. Go's reason for a cell shows on it until it is corrected; a
	 * held cell that did not read as its kind starts empty and its hint says what the workbook had. Reasons no field
	 * shows (a clash, a parent it waits for, the source key) are listed above the fields. Submitting saves the cells and
	 * retries the row (edit, then retry at the new version); a refusal shows on its fields or in the banner, with a link to the open row an edit would repeat. An existing source
	 * key is never edited (it is how the import knows the row); a row held without one takes one, its first field. An
	 * unread cell the person never types into goes back as the workbook had it (`retryPayload`), so the editors note
	 * each member typed into.
	 */
	import type { Snippet } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { DatePicker, FormSheet, Select, TextField } from '#lib/components/form/index.ts';
	import { Alert } from '#lib/components/ui/index.ts';
	import type { Form } from '#lib/hooks/use-form.svelte.ts';
	import { ROW_REFUSED } from '../inbox.svelte';
	import { INBOX_PATHS } from '../paths';
	import {
		ROW_EDITORS,
		ROW_INPUTS,
		fieldChoices,
		rowFields,
		rowFormSchema,
		type RowEditor,
		type RowField
	} from '../row-fields';
	import type { InboxPayload, InboxRowDto } from '../schemas';
	import {
		KIND_APP,
		editValues,
		fieldReasons,
		kindKey,
		reasonText,
		sheetReasons,
		unreadCells
	} from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		row: InboxRowDto;
		/** the values, and the members the person typed into (an unread cell left alone keeps the workbook's text) */
		onRetry: (values: InboxPayload, typed: ReadonlySet<string>) => Promise<void>;
		/** the open row the last edit would have repeated (409 `inbox_row_duplicate`) */
		twinId?: string | null;
	};
	let { open = $bindable(false), onOpenChange, row, onRetry, twinId = null }: Props = $props();

	type RowForm = Form<ReturnType<typeof rowFormSchema>>;

	const columns = $derived(rowFields(row));
	const read = $derived(editValues(row));
	const unread = $derived(unreadCells(row));
	const schema = $derived(rowFormSchema(row));
	const byField = $derived(fieldReasons(row));
	const listed = $derived(sheetReasons(row));
	// the open row an edit would repeat, in its own app's inbox
	const twinHref = $derived(twinId ? INBOX_PATHS[KIND_APP[row.kind]](twinId) : undefined);

	/** Go's reason for a cell stands while the cell still holds what Go read; once corrected it waits for the retry */
	const staleReason = (value: string | undefined, f: RowField) =>
		value === read[f.member] ? byField[f.member] : undefined;
	const errorOf = (form: RowForm, f: RowField) =>
		form.errors[f.member] ?? staleReason(form.values[f.member], f);
	/** what the workbook had, when it did not read; else how the cell is written (a formatted field needs no hint) */
	const hintOf = (f: RowField) =>
		unread[f.member] !== undefined
			? `The workbook had: ${unread[f.member]}`
			: f.format
				? undefined
				: ROW_INPUTS[f.input].hint;

	// the members typed into since the sheet opened (read at submit); the form starts on every open
	const typed = new SvelteSet<string>();
	const start = () => {
		typed.clear();
		return { ...read };
	};
	/** an editor's write: a change notes the member as typed into */
	const setter = (form: RowForm, f: RowField) => (value: string) => {
		if (value !== form.values[f.member]) typed.add(f.member);
		form.values[f.member] = value;
	};

	// the editor of each input kind: a keyed table of the snippets below, never a branch
	const EDITORS: Readonly<Record<RowEditor, Snippet<[RowField, RowForm]>>> = {
		text: textEditor,
		date: dateEditor,
		select: selectEditor
	};
</script>

{#snippet textEditor(field: RowField, form: RowForm)}
	<TextField
		label={field.label}
		name={field.member}
		bind:value={() => form.values[field.member], setter(form, field)}
		error={errorOf(form, field)}
		hint={hintOf(field)}
		format={field.format}
		inputmode={field.format ? undefined : ROW_INPUTS[field.input].inputmode}
	/>
{/snippet}

{#snippet dateEditor(field: RowField, form: RowForm)}
	<!-- `valueString` is the date as `toDateOnly` writes it (YYYY-MM-DD), the form Go reads -->
	<DatePicker
		label={field.label}
		name={field.member}
		bind:valueString={() => form.values[field.member], setter(form, field)}
		error={errorOf(form, field)}
		hint={hintOf(field)}
	/>
{/snippet}

{#snippet selectEditor(field: RowField, form: RowForm)}
	<Select
		label={field.label}
		bind:value={() => form.values[field.member], setter(form, field)}
		options={fieldChoices(field).map((c) => ({ value: c, label: c }))}
		placeholder="Choose"
		error={errorOf(form, field)}
		hint={hintOf(field)}
	/>
{/snippet}

<FormSheet
	bind:open
	{onOpenChange}
	title="Fix {kindKey(row.kind, row.source_key)}"
	description="Correct the cells and retry. The row is imported as soon as nothing stops it."
	submitLabel="Save and retry"
	{schema}
	initial={start}
	onSubmit={(values) => onRetry(values, typed)}
	formId="import-row-edit-form"
	errorLines={{ 404: ROW_REFUSED.notFound, 409: ROW_REFUSED.conflict }}
>
	{#snippet fields(form)}
		{#if twinHref}
			<Alert variant="tray" tone="warning" data-testid="import-row-twin">
				The same row is already open in the inbox.
				<!-- the refused edit cannot land, so the sheet closes before the leave guard would hold the link -->
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- INBOX_PATHS resolves it -->
				<a class="text-primary-text underline" href={twinHref} onclick={() => (open = false)}>
					Open that row
				</a>
			</Alert>
		{/if}
		{#if listed.length > 0}
			<Alert variant="tray" tone="warning">
				<ul class="m-0 flex list-disc flex-col gap-1 ps-4">
					{#each listed as reason, i (i)}<li>{reasonText(reason, row.kind)}</li>{/each}
				</ul>
			</Alert>
		{/if}
		{#each columns as field (field.member)}
			{@render EDITORS[ROW_EDITORS[field.input]](field, form)}
		{/each}
	{/snippet}
</FormSheet>
