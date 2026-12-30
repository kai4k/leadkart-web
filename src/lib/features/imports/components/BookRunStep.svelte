<script lang="ts">
	/**
	 * A whole workbook's run, then Done: every sheet in link order with where it stands (checking, importing, imported,
	 * failed and why, not imported because a sheet it links to was not) and its four counts (created, incomplete,
	 * already there, to fix). A lost connection offers the same chunk again. Done links each app's Import inbox that
	 * holds rows to fix and Complete your data, and offers the result workbook: every row with what LeadKart made of it.
	 */
	import { describeError } from '#lib/api/api-errors.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import ActionFooter from '#lib/components/form/ActionFooter.svelte';
	import { Alert, Button, Progress } from '#lib/components/ui/index.ts';
	import { formatCount } from '#lib/utils/format.ts';
	import type { BookRun } from '../book/book-run.svelte.ts';
	import {
		bookCreditImports,
		doneLinks,
		doneNote,
		runSheets,
		type RunSheet
	} from '../book/view-models.ts';
	import ImportCredits from './ImportCredits.svelte';

	type Props = {
		run: BookRun;
		onRetry: () => void;
		onDownload: () => void;
		onRestart: () => void;
		/** The result workbook is being written. */
		writing: boolean;
		/** The last try to write the result workbook failed. */
		writeFailed: boolean;
	};
	let { run, onRetry, onDownload, onRestart, writing, writeFailed }: Props = $props();

	const rows = $derived(runSheets(run.sheets, describeError));
	const links = $derived(run.state === 'done' ? doneLinks(run.sheets) : []);
	const credits = $derived(run.state === 'done' ? bookCreditImports(run.sheets) : []);
	const note = $derived(run.state === 'done' ? doneNote(run.sheets) : undefined);
	const count = (key: 'created' | 'incomplete' | 'alreadyThere' | 'toFix') => (row: RunSheet) =>
		formatCount(row[key]);

	const columns: DataTableColumn<RunSheet>[] = [
		{ id: 'sheet', header: 'Sheet', accessor: (row) => row.name, class: 'whitespace-nowrap' },
		{ id: 'created', header: 'Created', accessor: count('created'), align: 'end' },
		{ id: 'incomplete', header: 'Incomplete', accessor: count('incomplete'), align: 'end' },
		{ id: 'alreadyThere', header: 'Already there', accessor: count('alreadyThere'), align: 'end' },
		{ id: 'toFix', header: 'To fix', accessor: count('toFix'), align: 'end' },
		{ id: 'status', header: 'Status', accessor: (row) => row.status }
	];
</script>

<div class="flex min-h-0 flex-1 flex-col gap-(--space-fit-sm)">
	{#if run.state === 'running'}
		<Progress
			variant="meter"
			class="shrink-0"
			label={run.phase === 'check' ? 'Checking every sheet…' : 'Importing…'}
			valueLabel="{formatCount(run.progress.done)} of {formatCount(run.progress.of)} parts"
			value={run.progress.done}
			max={run.progress.of}
		/>
	{:else if run.state === 'offline'}
		<Alert variant="tray" tone="warning" class="shrink-0">
			Connection lost while importing: {describeError(run.failure)}
		</Alert>
	{:else if note}
		<p class="body-sm text-muted-foreground shrink-0">{note}</p>
	{/if}
	{#if writeFailed}
		<Alert variant="tray" tone="warning" class="shrink-0">
			The result could not be written. Try again.
		</Alert>
	{/if}

	<!-- the table is the step's one scrolling region (`data-fit-fill`, theme/layouts.css) -->
	<div data-fit-fill>
		<DataTable
			{columns}
			data={rows}
			getRowId={(row) => row.key}
			noun="sheets"
			caption={run.state === 'done' ? 'What each sheet became' : 'Sheets being imported'}
			density="compact"
		/>
	</div>

	{#if links.length > 0 || credits.length > 0}
		<div class="flex shrink-0 flex-wrap gap-(--space-fit-sm)">
			{#each links as link (link.href)}
				<Button variant="secondary" href={link.href}>{link.label}</Button>
			{/each}
			<ImportCredits imports={credits} />
		</div>
	{/if}

	<ActionFooter>
		{#if run.state === 'done'}
			<Button variant="ghost" onclick={onRestart}>Import another workbook</Button>
			<Button disabled={writing} onclick={onDownload}>Download the result</Button>
		{:else if run.state === 'offline'}
			<Button onclick={onRetry}>Try again</Button>
		{/if}
	</ActionFooter>
</div>
