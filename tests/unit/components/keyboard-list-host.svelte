<script lang="ts">
	/** A selectable ListPane with a search box and a create action: the keys a list answers to. */
	import ListPane from '#lib/components/data/ListPane.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import ListToolbar from '#lib/components/data/ListToolbar.svelte';
	import { createBulkSelection } from '#lib/hooks/use-bulk-selection.svelte.ts';

	type Item = { id: string; name: string };
	let {
		items,
		onOpen,
		onNew,
		expose
	}: {
		items: Item[];
		onOpen: (id: string) => void;
		onNew: () => void;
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
	testId="keyboard-list"
	{selection}
>
	{#snippet action()}
		<button type="button" onclick={onNew}>New lead</button>
	{/snippet}
	{#snippet toolbar()}
		<ListToolbar search={{ value: '', onSearch: () => {}, label: 'Search leads' }} />
	{/snippet}
	{#snippet row(item: Item)}
		<ListRow onclick={() => onOpen(item.id)}>
			{#snippet title()}{item.name}{/snippet}
		</ListRow>
	{/snippet}
</ListPane>
<p><button type="button" data-testid="outside">Elsewhere</button></p>
