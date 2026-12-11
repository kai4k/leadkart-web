<script lang="ts" generics="Row">
	/**
	 * Review: every row of the file with Go's verdict (a dry run: nothing is written). A row that needs a fix is edited
	 * in place (each value is an `EditableCell`) and checked again at once; a row can be left out and put back.
	 * Approve commits the ready rows (a per-row kind's rows to fix too: Go holds them in the app's Import inbox, as the
	 * footer says beside it), and waits while a check runs (its verdicts may still change what is ready). Every row is
	 * one line: its result cell holds the status and one sentence, and what Go noted of a value marks that value's cell.
	 * Beside the summary, the GST % values the rows use that the company has no active rate for (`GstRatesTray`); while
	 * the company's GST rates are still being set up, the tray says so and Approve waits for them (the dry run still shows).
	 * The table is the step's one scrolling region: it fills what the sheet leaves it (below the screen-fit floor and on
	 * a phone the page scrolls and the table keeps its own height).
	 */
	import { describeError } from '#lib/api/errors.ts';
	import { StatusChips, type DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import EditableCell from '#lib/components/data/EditableCell.svelte';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { TagInput, TextField } from '#lib/components/form/index.ts';
	import { Alert, Button, EmptyState, Progress, StatusPill } from '#lib/components/ui/index.ts';
	import type { Checker } from '../checker.svelte.ts';
	import { formatCount } from '#lib/utils/format.ts';
	import type { ImportDraft } from '../draft.svelte.ts';
	import GstRatesTray from './GstRatesTray.svelte';
	import { createGstCheck } from '../gst-check.svelte.ts';
	import {
		draftGstValues,
		inReviewFilter,
		ofText,
		REVIEW_STATUS_LABELS,
		REVIEW_STATUS_OPTIONS,
		reviewRows,
		reviewSummary,
		tags,
		type ReviewRow
	} from '../view-models.ts';

	type Props = {
		draft: ImportDraft<Row>;
		checker: Checker;
		/** Checks every row again (after a dry run failed). */
		onCheck: () => void;
		onApprove: () => void;
		onCancel: () => void;
	};
	let { draft, checker, onCheck, onApprove, onCancel }: Props = $props();

	type Filter = 'ready' | 'fix';
	let filter = $state<Filter | null>(null);

	const fields = $derived(Object.fromEntries(draft.kind.fields.map((f) => [f.key, f])));
	// one list for every row's pill; the Result column sorts and reads by its label
	const statusOptions = [...REVIEW_STATUS_OPTIONS];
	const rows = $derived(reviewRows(draft, checker.busy));
	const shown = $derived.by(() => {
		const keep = filter;
		return keep === null ? rows : rows.filter((row) => inReviewFilter(row, keep));
	});
	const progress = $derived(checker.progress);
	const checking = $derived(checker.busy && progress.done < progress.total);
	const toSend = $derived(draft.counts.toSend);
	const gstValues = $derived(draftGstValues(draft));
	const gst = createGstCheck(() => gstValues);
	// a per-row kind sends its rows to fix too: Go holds them in the Import inbox
	const toInbox = $derived(Boolean(draft.kind.perRow) && draft.counts.fix > 0);
	const uid = $props.id();
	const inboxId = `${uid}-inbox`;
	const gstId = `${uid}-gst`;
	// what Approve's state is explained by: where rows to fix go, and why it waits
	const approveNotes = $derived(
		[toInbox ? inboxId : '', gst.settingUp ? gstId : ''].filter(Boolean).join(' ') || undefined
	);

	const result: DataTableColumn<ReviewRow> = {
		id: 'result',
		header: 'Result',
		accessor: (row) => REVIEW_STATUS_LABELS[row.status],
		cell: resultCell
	};
	const fieldColumns = $derived(
		draft.kind.fields.map((field) => ({
			id: field.key,
			header: field.label,
			accessor: (row: ReviewRow) => row.values[field.key],
			cell: valueCell
		}))
	);
	// a per-row kind's sheet is wide (a workbook sheet's every column): its verdict comes first, where it is seen
	const columns: DataTableColumn<ReviewRow>[] = $derived([
		{ id: 'row', header: 'Row', accessor: (row) => row.rowLabel, class: 'w-24 whitespace-nowrap' },
		...(draft.kind.perRow ? [result, ...fieldColumns] : [...fieldColumns, result])
	]);

	function edit(row: ReviewRow, field: string, value: string): void {
		draft.edit(row.index, field, value);
		checker.recheck(row.index);
	}
</script>

{#snippet valueCell(row: ReviewRow, key: string)}
	{@const field = fields[key]}
	{#if field}
		<EditableCell
			label="Edit {field.label.toLowerCase()}, {row.rowLabel.toLowerCase()}"
			value={row.values[key] ?? ''}
			error={row.fieldErrors[key]}
			hint={row.fieldNotes[key]}
			disabled={row.landed}
			onSave={(value) => edit(row, key, value)}
		>
			{#snippet editor({ value, set })}
				{#if field.editor === 'tags'}
					<TagInput
						label={field.label}
						bind:value={() => tags.of(value), (list) => set(tags.text(list))}
					/>
				{:else}
					<TextField
						type={field.editor === 'email' ? 'email' : 'text'}
						label={field.label}
						bind:value={() => value, set}
					/>
				{/if}
			{/snippet}
		</EditableCell>
	{/if}
{/snippet}

{#snippet resultCell(row: ReviewRow)}
	<!-- one line: the status and its one sentence (the error to fix, or what the record misses) -->
	<div class="flex items-center gap-2 whitespace-nowrap">
		<StatusPill value={row.status} options={statusOptions} />
		{#if row.error}<span class="body-sm text-destructive">{row.error}</span>{/if}
		{#if row.notes.length > 0}
			<span class="body-sm text-muted-foreground">{row.notes.join(' ')}</span>
		{/if}
	</div>
{/snippet}

{#snippet rowActions(row: ReviewRow)}
	{#if !row.landed}
		{@const excluded = row.status === 'excluded'}
		<Button
			variant="ghost"
			size="sm"
			aria-label="{excluded ? 'Put back' : 'Leave out'} {row.rowLabel.toLowerCase()}"
			onclick={() => checker.exclude(row.index, !excluded)}
		>
			{excluded ? 'Put back' : 'Leave out'}
		</Button>
	{/if}
{/snippet}

{#snippet empty()}
	<EmptyState title="No rows here" />
{/snippet}

<div class="flex min-h-0 flex-1 flex-col gap-(--space-fit-sm)">
	<div class="flex shrink-0 flex-wrap items-center justify-between gap-(--space-fit-sm)">
		<p class="body-sm text-muted-foreground tabular-nums">
			{reviewSummary(draft.counts)}
		</p>
		<!-- said once a check settles, not at every batch of verdicts (a 20,000-row file lands in 40) -->
		<p class="sr-only" aria-live="polite">{checker.busy ? '' : reviewSummary(draft.counts)}</p>
		<!-- between the summary and the chips on a wide screen; its own line when narrow -->
		{#if gstValues.length > 0}
			<GstRatesTray check={gst} id={gstId} class="w-auto min-w-0 flex-1 basis-80" />
		{/if}
		<StatusChips
			label="Show rows"
			options={[
				{ value: 'ready', label: 'Ready', count: draft.counts.ready },
				{ value: 'fix', label: 'Needs a fix', count: draft.counts.fix }
			]}
			value={filter}
			onChange={(next) => (filter = next === 'ready' || next === 'fix' ? next : null)}
		/>
	</div>

	{#if checking}
		<Progress
			variant="meter"
			class="shrink-0"
			label="Checking rows…"
			valueLabel={ofText(progress.done, progress.total)}
			value={progress.done}
			max={progress.total}
		/>
	{/if}
	{#if checker.failure && !checker.busy}
		<Alert variant="tray" tone="danger" class="shrink-0">
			<div class="flex flex-wrap items-center justify-between gap-(--space-fit-sm)">
				<p>{describeError(checker.failure)}</p>
				<Button variant="secondary" size="sm" onclick={onCheck}>Check rows</Button>
			</div>
		</Alert>
	{/if}

	<!-- the fit region hands the table the room left (its own scroller is the step's only one); below the screen-fit
	     floor the sheet is natural and the table keeps its own cap (`data-fit-fill`, theme/layouts.css) -->
	<div data-fit-fill>
		<DataTable
			{columns}
			data={shown}
			getRowId={(row) => String(row.index)}
			noun="rows"
			caption="Rows of {draft.fileName}"
			{rowActions}
			{empty}
		/>
	</div>

	<ActionFooter>
		{#if toInbox}
			<p id={inboxId} class="body-sm text-muted-foreground me-auto self-center">
				Rows to fix go to the Import inbox.
			</p>
		{/if}
		<Button variant="ghost" onclick={onCancel}>Cancel import</Button>
		{#if draft.counts.created + draft.counts.held === 0}
			<Button variant="secondary" onclick={draft.back}>Back</Button>
		{/if}
		<Button
			disabled={checker.busy || toSend === 0 || gst.settingUp}
			aria-describedby={approveNotes}
			onclick={onApprove}
		>
			Approve {formatCount(toSend)}
		</Button>
	</ActionFooter>
</div>
