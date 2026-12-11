<script lang="ts">
	/**
	 * Review of a whole workbook: each v1 sheet it has, its rows read, its warnings and what it will do (imported,
	 * refused and why, not imported because the person may not import its kind, or no rows) with the sheet's own notes
	 * (an unknown column, merged cells); above it, the workbook's own (a sheet that is not v1). A cell's own warning is
	 * counted here and written in the result workbook beside its row. Above the sheets, the GST % values the sheets to
	 * import use that the company has no active rate for (`GstRatesTray`); while the company's GST rates are still being
	 * set up, the tray says so and Import waits for them (the review still shows). One primary action: Import.
	 */
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { formatCount } from '#lib/utils/format.ts';
	import type { Book } from '../book/book.ts';
	import {
		bookGstValues,
		bookNotes,
		reviewSheets,
		reviewSummary,
		type ReviewSheet
	} from '../book/view-models.ts';
	import GstRatesTray from './GstRatesTray.svelte';
	import { createGstCheck } from '../gst-check.svelte.ts';

	type Props = {
		book: Book;
		fileName: string;
		onImport: () => void;
		onBack: () => void;
	};
	let { book, fileName, onImport, onBack }: Props = $props();

	const sheets = $derived(reviewSheets(book.sheets));
	const notes = $derived(bookNotes(book));
	const summary = $derived(reviewSummary(fileName, book.sheets));
	const gstValues = $derived(bookGstValues(book.sheets));
	const gst = createGstCheck(() => gstValues);
	const gstId = $props.id();

	const columns: DataTableColumn<ReviewSheet>[] = [
		{ id: 'sheet', header: 'Sheet', accessor: (row) => row.name, class: 'whitespace-nowrap' },
		{ id: 'rows', header: 'Rows', accessor: (row) => formatCount(row.rows), align: 'end' },
		{
			id: 'warnings',
			header: 'Warnings',
			accessor: (row) => formatCount(row.warnings),
			align: 'end'
		},
		{ id: 'action', header: 'What happens', accessor: (row) => row.action, cell: actionCell }
	];
</script>

{#snippet actionCell(row: ReviewSheet)}
	<p>{row.action}</p>
	{#each row.notes as note, i (i)}
		<p class="caption text-muted-foreground">{note}</p>
	{/each}
{/snippet}

<div class="flex min-h-0 flex-1 flex-col gap-(--space-fit-sm)">
	<!-- the summary, and beside it on a wide screen the GST tray (its own line when narrow): the table keeps its room -->
	<div class="flex shrink-0 flex-wrap items-center gap-(--space-fit-sm)">
		<div>
			<p class="body-sm text-muted-foreground">
				{summary.line}
			</p>
			{#each notes as note, i (i)}
				<p class="body-sm text-muted-foreground">{note}</p>
			{/each}
		</div>
		<GstRatesTray check={gst} id={gstId} class="w-auto min-w-0 flex-1 basis-80" />
	</div>

	<!-- the table is the step's one scrolling region: it fills what the sheet leaves it (below the screen-fit floor and
	     on a phone the page scrolls and the table keeps its own height) -->
	<div data-fit-fill>
		<DataTable
			{columns}
			data={sheets}
			getRowId={(row) => row.key}
			noun="sheets"
			caption="Sheets of {fileName}"
			density="compact"
		/>
	</div>

	<ActionFooter>
		<Button variant="ghost" onclick={onBack}>Choose another file</Button>
		<Button
			disabled={summary.sending === 0 || gst.held}
			aria-describedby={gst.settingUp ? gstId : undefined}
			onclick={onImport}
		>
			Import
		</Button>
	</ActionFooter>
</div>
