<script lang="ts">
	import {
		SupplyApp,
		SUPPLY_CATALOGUE_LIST,
		SUPPLY_CONTACTS_LIST
	} from '#lib/features/operator/supply/operator-supply-screens.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	// each list's state: URL filters and sort, and the typed search (page state; Back brings it back through the snapshot)
	const list = createListState(SUPPLY_CONTACTS_LIST, () => params.view);
	const catalogue = createListState(SUPPLY_CATALOGUE_LIST);
	export const snapshot = {
		capture: () => ({ contacts: list.snapshot.capture(), catalogue: catalogue.snapshot.capture() }),
		restore: (kept: {
			contacts: ReturnType<typeof list.snapshot.capture>;
			catalogue: ReturnType<typeof catalogue.snapshot.capture>;
		}) => {
			list.snapshot.restore(kept.contacts);
			catalogue.snapshot.restore(kept.catalogue);
		}
	};
</script>

<SupplyApp view={params.view} id={params.id} listState={list} catalogueState={catalogue} />
