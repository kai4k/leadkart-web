<script lang="ts">
	/**
	 * A report on a wide screen; the totals row is Go's. With `onSort` Go orders the rows, else the
	 * loaded ones are sorted here. With `drill`, a grouped row's first cell opens its records.
	 */
	import {
		DataTable,
		type DataTableColumn,
		type DataTableSorting,
		type SortState
	} from '#lib/components/data/data-table/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Table from '#lib/components/ui/table/index.ts';
	import { StatusPill } from '#lib/components/ui/index.ts';
	import { isNumeric, sortValueOf, type ReportRowView, type ReportView } from '../view-models';
	import { rowHref } from '../row-href';

	type Props = {
		view: ReportView;
		sortable?: boolean;
		onSort?: (next: SortState) => void;
		drill?: (row: ReportRowView) => (() => void) | undefined;
	};
	let { view, sortable = true, onSort, drill }: Props = $props();

	const sorting = $derived<DataTableSorting>(
		!sortable
			? { mode: 'none' }
			: onSort
				? {
						mode: 'server',
						state: view.sort ? { id: view.sort.key, desc: view.sort.dir === 'desc' } : null,
						onChange: onSort
					}
				: { mode: 'client' }
	);

	const columns = $derived(
		view.columns.map((column, index): DataTableColumn<ReportRowView> => ({
			id: column.key,
			header: column.label,
			accessor: (row) => row.text[column.key],
			cell: column.key === 'held' ? held : index === 0 && drill ? opens : undefined,
			sortable,
			sortValue: sortValueOf(column),
			primary: index === 0,
			align: isNumeric(column.kind) ? 'end' : 'start',
			hideBelow: column.priority === 2 ? 'md' : column.priority === 3 ? 'lg' : undefined
		}))
	);
	// every row has a record behind it, or none of them is a link
	const href = $derived(
		view.rows.every((row) => row.ref && rowHref(row.ref))
			? (row: ReportRowView) => (row.ref && rowHref(row.ref)) || ''
			: undefined
	);
	const hidden = { 1: '', 2: 'hidden md:table-cell', 3: 'hidden lg:table-cell' };
</script>

{#snippet held(row: ReportRowView)}
	{#if row.values.held === true}<StatusPill value="Held" />{/if}
{/snippet}

{#snippet opens(row: ReportRowView, id: string)}
	{@const open = drill?.(row)}
	{#if open}
		<Button variant="link" size="sm" onclick={open}>{row.text[id]}</Button>
	{:else}
		{row.text[id]}
	{/if}
{/snippet}

<DataTable
	{columns}
	data={view.rows}
	getRowId={(row) => row.id}
	noun="rows"
	caption={view.title}
	{sorting}
	rowHref={href}
>
	{#snippet footer()}
		{#if view.totals.length > 0}
			<Table.Row>
				{#each view.columns as column, index (column.key)}
					<Table.Cell
						class={[hidden[column.priority as 1 | 2 | 3], isNumeric(column.kind) && 'text-end']}
					>
						{view.totals.find((t) => t.key === column.key)?.text ?? (index === 0 ? 'Total' : '')}
					</Table.Cell>
				{/each}
			</Table.Row>
		{/if}
	{/snippet}
</DataTable>
