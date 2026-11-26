<script lang="ts">
	/** A DataTable with no preferences context: density comes from <html data-density> or the prop. */
	import DataTable from '#lib/components/data/data-table/DataTable.svelte';
	import type { DataTableColumn } from '#lib/components/data/data-table/types.ts';

	type Row = { id: string; name: string };

	let { density }: { density?: 'compact' | 'default' } = $props();

	const columns: DataTableColumn<Row>[] = [{ id: 'name', header: 'Name', accessor: (r) => r.name }];
	const data: Row[] = [{ id: 'a', name: 'Alice' }];
</script>

<DataTable {columns} {data} getRowId={(r: Row) => r.id} noun="people" {density} />
