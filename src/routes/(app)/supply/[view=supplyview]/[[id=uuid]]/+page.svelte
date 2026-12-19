<script lang="ts">
	import { SupplyApp, SUPPLY_CONTACTS_LIST } from '#lib/features/operator/supply/app.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	// the list's state: URL filters and sort, and the typed search (page state; Back brings it back through the snapshot)
	const list = createListState(SUPPLY_CONTACTS_LIST, () => params.view);
	export const snapshot = list.snapshot;
</script>

<SupplyApp view={params.view} id={params.id} listState={list} />
