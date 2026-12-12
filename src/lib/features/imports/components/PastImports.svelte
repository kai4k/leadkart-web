<script lang="ts">
	/**
	 * PastImports: the company's imports of one kind, newest first (Go's import log, loaded as the table scrolls): when,
	 * which file, who imported it (LeadKart support is never named), what it created and what failed, and how it ended.
	 */
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import { EmptyState, StatusPill } from '#lib/components/ui/index.ts';
	import { FileSpreadsheet } from '#lib/icons/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { pastImportsList } from '../queries.ts';
	import type { ImportKindKey, ImportLogEntry } from '../types.ts';
	import {
		actorIds,
		PAST_IMPORT_STATUS_LABELS,
		PAST_IMPORT_STATUS_OPTIONS,
		pastImportRow,
		type PastImportRow
	} from '../view-models.ts';

	let { kind, label }: { kind: ImportKindKey; label?: string } = $props();
	const title = $derived(label ? `Past imports: ${label}` : 'Past imports');

	const headingId = $props.id();
	const list = pastImportsList(() => kind);
	const names = memberNamesQuery(() => actorIds(list.items));
	const statusOptions = [...PAST_IMPORT_STATUS_OPTIONS];
	// each line as the table shows it, by id (the table walks the log's own entries: it pages the list)
	const nameOf = (id: string) => attributionName(names.data ?? new Map(), id);
	const views = $derived(
		Object.fromEntries(list.items.map((entry) => [entry.id, pastImportRow(entry, nameOf)]))
	);
	const view = (entry: ImportLogEntry): PastImportRow =>
		views[entry.id] ?? pastImportRow(entry, nameOf);

	const columns: DataTableColumn<ImportLogEntry>[] = [
		{ id: 'when', header: 'When', accessor: (e) => view(e).when, cell: whenCell, primary: true },
		{ id: 'file', header: 'File', accessor: (e) => view(e).file, class: 'max-w-xs truncate' },
		{ id: 'by', header: 'By', accessor: (e) => view(e).by, hideBelow: 'md' },
		{ id: 'created', header: 'Created', accessor: (e) => view(e).created, align: 'end' },
		{ id: 'failed', header: 'Failed', accessor: (e) => view(e).failed, align: 'end' },
		{
			id: 'status',
			header: 'Status',
			accessor: (e) => PAST_IMPORT_STATUS_LABELS[view(e).state],
			cell: statusCell
		}
	];
</script>

{#snippet whenCell(entry: ImportLogEntry)}
	{@const row = view(entry)}
	<time datetime={row.datetime}>{row.when}</time>
{/snippet}

{#snippet statusCell(entry: ImportLogEntry)}
	{@const row = view(entry)}
	<StatusPill value={row.state} options={statusOptions} />
{/snippet}

{#snippet empty()}
	<EmptyState icon={FileSpreadsheet} title="No imports yet" />
{/snippet}

<section aria-labelledby={headingId} class="stack stack-tight">
	<h2 id={headingId} class="h6">{title}</h2>
	<DataTable
		{columns}
		data={list.items}
		getRowId={(r) => r.id}
		noun="imports"
		caption={title}
		{empty}
		pagination={{ mode: 'cursor', list }}
	/>
</section>
