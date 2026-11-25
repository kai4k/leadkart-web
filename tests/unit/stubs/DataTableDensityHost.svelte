<script lang="ts">
	/** A DataTable under the preferences context the root layout gives it. */
	import DataTable from '#lib/components/data/data-table/DataTable.svelte';
	import type { DataTableColumn } from '#lib/components/data/data-table/types.ts';
	import {
		createPreferences,
		noopStorage,
		setPreferences,
		type Preferences
	} from '#lib/features/preferences/index.ts';

	type Row = { id: string; name: string };

	let { prefs = {}, density }: { prefs?: Partial<Preferences>; density?: 'compact' | 'default' } =
		$props();

	const columns: DataTableColumn<Row>[] = [{ id: 'name', header: 'Name', accessor: (r) => r.name }];
	const data: Row[] = [{ id: 'a', name: 'Alice' }];

	// svelte-ignore state_referenced_locally
	setPreferences(createPreferences({ ...prefs } as Preferences, noopStorage, () => null));
</script>

<DataTable {columns} {data} getRowId={(r: Row) => r.id} noun="people" {density} />
