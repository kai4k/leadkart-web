<script lang="ts" generics="T extends object">
	/**
	 * ListRegister: the register layout of a list (the accounts lists, `ListToolbar`'s layout switch). A `DataTable` over
	 * the list's loaded rows (cursor paging, windowed past 100 rows), sorted by Go: a sortable header sets the list's
	 * sort to its column's offered value, or its pair on a second click (`nextRegisterSort`); a column the list does not
	 * offer a sort for has no sort button. The Columns menu shows and hides columns (`visibleColumns`, kept by the page
	 * or a saved view). The footer counts the shown rows and totals each `total` column over them, labelled so: the
	 * rows not loaded yet are not in it.
	 */
	import { _ } from 'svelte-i18n';
	import * as Table from '#lib/components/ui/table/index.ts';
	import type { InfiniteList } from '#lib/hooks/use-infinite-list.svelte.ts';
	import type { ListSort } from '#lib/hooks/use-list-sort.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { cn } from '#lib/utils/cn.ts';
	import DataTable from './data-table/DataTable.svelte';
	import DataTableColumnsMenu from './data-table/DataTableColumnsMenu.svelte';
	import type { DataTableColumn, SortState } from './data-table/types.ts';
	import {
		nextRegisterSort,
		registerSortOf,
		registerTotals,
		type RegisterColumn
	} from './list-register-columns.ts';

	type Props = {
		list: InfiniteList<T>;
		columns: RegisterColumn<T>[];
		sort: ListSort;
		/** the ids of the columns shown, in `columns` order */
		visibleColumns: string[];
		onColumnsChange: (ids: string[]) => void;
		/** where a row opens (its record's page) */
		rowHref: (row: T) => string;
		getRowId?: (row: T) => string;
		/** QueryState copy ("Loading bills", "No bills yet") */
		noun: string;
		caption?: string;
	};
	let {
		list,
		columns,
		sort,
		visibleColumns,
		onColumnsChange,
		rowHref,
		getRowId = (row: T) => (row as { id: string }).id,
		noun,
		caption
	}: Props = $props();

	const shown = $derived(columns.filter((c) => visibleColumns.includes(c.id)));
	const display = (column: RegisterColumn<T>, row: T) => {
		const v = column.cell(row);
		return column.money && typeof v === 'number' ? formatMoney(v) : v;
	};
	const tableColumns = $derived<DataTableColumn<T>[]>(
		shown.map((c, i) => ({
			id: c.id,
			header: c.header,
			accessor: (row: T) => display(c, row),
			sortable: registerSortOf(c, sort.spec) !== null,
			align: c.align,
			primary: i === 0
		}))
	);
	// the Columns menu lists every column, shown or not
	const menuColumns = $derived<DataTableColumn<T>[]>(
		columns.map((c) => ({ id: c.id, header: c.header }))
	);
	const visibility = $derived(
		Object.fromEntries(columns.map((c) => [c.id, visibleColumns.includes(c.id)]))
	);
	const active = $derived.by<SortState>(() => {
		const key = sort.value.slice(0, sort.value.lastIndexOf(':'));
		const column = shown.find((c) => registerSortOf(c, sort.spec)?.startsWith(`${key}:`) ?? false);
		return column ? { id: column.id, desc: sort.value.endsWith(':desc') } : null;
	});
	const totals = $derived(registerTotals(shown, list.items));

	function onSortChange(next: SortState) {
		// a click on the sorted column comes back as its toggle (or null): the column is the active one
		const id = next === null || next.id === active?.id ? active?.id : next.id;
		const column = shown.find((c) => c.id === id);
		const value = column ? nextRegisterSort(column, sort.value, sort.spec) : null;
		if (value !== null && value !== sort.value) sort.set(value);
	}

	function toggle(id: string, visible: boolean) {
		// the last shown column stays (the menu offers no way to hide it either)
		if (!visible && visibleColumns.length === 1 && visibleColumns[0] === id) return;
		const ids = visible ? [...visibleColumns, id] : visibleColumns.filter((v) => v !== id);
		onColumnsChange(columns.filter((c) => ids.includes(c.id)).map((c) => c.id));
	}
</script>

<div class="stack stack-tight" data-slot="list-register">
	<div class="flex justify-end">
		<DataTableColumnsMenu columns={menuColumns} {visibility} onToggle={toggle} />
	</div>
	<DataTable
		columns={tableColumns}
		data={list.items}
		{getRowId}
		{noun}
		{caption}
		{rowHref}
		pagination={{ mode: 'cursor', list }}
		sorting={{ mode: 'server', state: active, onChange: onSortChange }}
	>
		{#snippet footer()}
			<Table.Row>
				{#each shown as column, i (column.id)}
					<Table.Cell class={cn(column.align === 'end' && 'text-end')}>
						<!-- the count leads the row; a total column that leads keeps its total under it -->
						{#if i === 0}
							<span class="body-sm text-muted-foreground block">
								{$_('list.shownRows', { values: { count: list.items.length } })}
							</span>
						{/if}
						{#if column.total}
							<span class="caption text-muted-foreground block">{$_('list.shownTotal')}</span>
							<span class="tabular-nums">
								{column.money ? formatMoney(totals[column.id]) : totals[column.id]}
							</span>
						{/if}
					</Table.Cell>
				{/each}
			</Table.Row>
		{/snippet}
	</DataTable>
</div>
