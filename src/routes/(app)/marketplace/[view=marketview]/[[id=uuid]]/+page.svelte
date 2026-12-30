<script lang="ts">
	import { MarketplaceApp } from '#lib/features/marketplace/marketplace-screens.ts';
	import { MARKETPLACE_LIST } from '#lib/features/marketplace/list-config.ts';
	import { createListState } from '#lib/hooks/index.ts';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();

	// the list's state: URL filters and sort, and the typed search (page state; Back brings it back through the snapshot)
	const list = createListState(MARKETPLACE_LIST, () => params.view);
	export const snapshot = list.snapshot;
</script>

<MarketplaceApp view={params.view} id={params.id} listState={list} />
