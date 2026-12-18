<script lang="ts">
	/** A selectable ListPane whose rows are ListRows that open on click (the shape every app's list takes). */
	import ListPane from '#lib/components/data/ListPane.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import type { BulkAction } from '#lib/components/data/BulkActionBar.svelte';
	import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';

	type Item = { id: string; name: string };
	let {
		items,
		bulkActions,
		onOpen,
		expose
	}: {
		items: Item[];
		bulkActions: BulkAction[];
		onOpen: (id: string) => void;
		expose: (selection: ReturnType<typeof createBulkSelection<Item>>) => void;
	} = $props();

	const selection = createBulkSelection<Item>();
	// svelte-ignore state_referenced_locally
	expose(selection);
	const list = $derived({
		items,
		state: 'ready',
		hasNextPage: false,
		isFetchingNextPage: false,
		truncated: false,
		sentinelRef: null,
		query: { error: null, refetch: () => {} }
	});
</script>

<ListPane
	list={list as never}
	app="leads"
	title="Leads"
	noun="leads"
	empty={{ title: 'None', description: 'No one.' }}
	rowKey={(r: Item) => r.id}
	testId="selectable-list"
	{selection}
	{bulkActions}
>
	{#snippet toolbar()}<div data-testid="host-toolbar">Search</div>{/snippet}
	{#snippet row(item: Item)}
		<ListRow onclick={() => onOpen(item.id)}>
			{#snippet title()}{item.name}{/snippet}
		</ListRow>
	{/snippet}
</ListPane>
