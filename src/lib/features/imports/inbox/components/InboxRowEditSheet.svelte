<script lang="ts">
	/**
	 * Correct a held row's cells and land it again: one field per workbook column of its kind (`ROW_FIELDS`), each the
	 * text of the cell as Go parses it, with the reason Go gave for that cell under it (else how the cell is written).
	 * Submitting retries the row with the edited cells; a refusal shows on its fields or in the sheet's banner, and the
	 * row stays held. The source key is never edited: it is how the import knows the row.
	 */
	import { z } from 'zod';
	import { FormSheet, TextField } from '#lib/components/form/index.ts';
	import { Alert } from '#lib/components/ui/index.ts';
	import { ROW_REFUSED } from '../inbox.svelte';
	import { ROW_FIELDS, ROW_INPUTS, type RowField } from '../row-fields';
	import type { InboxPayload, InboxRowDto } from '../schemas';
	import { editValues, fieldReasons, kindKey, reasonLine } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		row: InboxRowDto;
		onRetry: (values: InboxPayload) => Promise<void>;
	};
	let { open = $bindable(false), onOpenChange, row, onRetry }: Props = $props();

	const columns = $derived(ROW_FIELDS[row.kind]);
	const read = $derived(editValues(row));
	const schema = $derived(z.object(Object.fromEntries(columns.map((f) => [f.member, z.string()]))));
	const byField = $derived(fieldReasons(row));
	/** the reasons no field carries (a clash, a parent it waits for): said once, above the fields */
	const rowReasons = $derived(row.reasons.filter((r) => !r.field));

	/** Go's reason for a cell stands while the cell still holds what Go read; once corrected it waits for the retry */
	const staleReason = (value: string | undefined, f: RowField) =>
		value === read[f.member] ? byField[f.member] : undefined;

	const hintOf = (f: RowField) =>
		f.choices ? `One of ${f.choices}` : f.format ? undefined : ROW_INPUTS[f.input].hint;
</script>

<FormSheet
	bind:open
	{onOpenChange}
	title="Fix {kindKey(row.kind, row.source_key)}"
	description="Correct the cells and retry. The row is imported as soon as nothing stops it."
	submitLabel="Retry"
	{schema}
	initial={() => ({ ...read })}
	onSubmit={onRetry}
	formId="import-row-edit-form"
	errorLines={{ 404: ROW_REFUSED.notFound, 409: ROW_REFUSED.conflict }}
>
	{#snippet fields(form)}
		{#if rowReasons.length > 0}
			<Alert variant="tray" tone="warning">
				<ul class="m-0 flex list-disc flex-col gap-1 ps-4">
					{#each rowReasons as reason, i (i)}<li>{reasonLine(reason, row.kind)}</li>{/each}
				</ul>
			</Alert>
		{/if}
		{#each columns as field (field.member)}
			<TextField
				label={field.label}
				name={field.member}
				bind:value={form.values[field.member]}
				error={form.errors[field.member] ?? staleReason(form.values[field.member], field)}
				hint={hintOf(field)}
				format={field.format}
				inputmode={field.format ? undefined : ROW_INPUTS[field.input].inputmode}
			/>
		{/each}
	{/snippet}
</FormSheet>
