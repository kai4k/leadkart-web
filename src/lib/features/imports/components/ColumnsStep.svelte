<script lang="ts" generics="Row">
	/**
	 * Columns: which column of the file fills each field of the kind (the draft suggests one by name), or "Not in this
	 * file". The first rows of the file sit below in a tray, so the person sees what each column holds. Next waits until
	 * every required field has a column. A field whose name the file holds twice is left for the person, and says so.
	 */
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Select } from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { repeatedColumns } from '../import-column-matching.ts';
	import type { ImportDraft } from '../draft.svelte.ts';

	type Props = { draft: ImportDraft<Row>; onNext: () => void };
	let { draft, onNext }: Props = $props();

	const NONE = '';
	const PREVIEW_ROWS = 3;
	const hintId = $props.id();

	const headers = $derived(draft.table?.headers ?? []);
	const repeated = $derived(repeatedColumns(draft.kind.fields, headers));
	const options = $derived([
		...headers.map((header, i) => ({ value: String(i), label: header })),
		{ value: NONE, label: 'Not in this file' }
	]);
	const preview = $derived(
		(draft.table?.rows.slice(0, PREVIEW_ROWS) ?? []).map((cells, index) => ({ index, cells }))
	);
	const previewColumns: DataTableColumn<{ index: number; cells: readonly string[] }>[] = $derived(
		headers.map((header, i) => ({ id: String(i), header, accessor: (row) => row.cells[i] }))
	);

	const columnOf = (field: string): string => {
		const column = draft.columns[field];
		return column == null ? NONE : String(column);
	};
	const setColumn = (field: string, value: string): void =>
		draft.setColumn(field, value === NONE ? null : Number(value));
</script>

<div class="flex min-h-0 flex-1 flex-col gap-(--space-fit-md)">
	<div class="stack min-h-0 flex-1 overflow-y-auto">
		<div class="grid gap-(--space-fit-sm) sm:grid-cols-2 xl:grid-cols-3">
			{#each draft.kind.fields as field (field.key)}
				<Select
					label={field.label}
					required={field.required}
					hint={repeated[field.key] && columnOf(field.key) === NONE
						? `${repeated[field.key]} appears twice: choose its column`
						: undefined}
					{options}
					bind:value={() => columnOf(field.key), (value) => setColumn(field.key, value)}
				/>
			{/each}
		</div>
		<section
			aria-labelledby="{hintId}-preview"
			class="material-tray rounded-card stack stack-tight p-3"
		>
			<h2 id="{hintId}-preview" class="h6">The first rows of the file</h2>
			<DataTable
				columns={previewColumns}
				data={preview}
				getRowId={(row) => String(row.index)}
				noun="rows"
				caption="The first rows of the file"
			/>
		</section>
	</div>

	<ActionFooter>
		{#if !draft.canNext}
			<p id={hintId} class="body-sm text-muted-foreground self-center">
				Match a column for every required field
			</p>
		{/if}
		<Button variant="secondary" onclick={draft.back}>Back</Button>
		<Button
			disabled={!draft.canNext}
			aria-describedby={draft.canNext ? undefined : hintId}
			onclick={onNext}
		>
			Next
		</Button>
	</ActionFooter>
</div>
