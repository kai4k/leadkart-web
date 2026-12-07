<script lang="ts" generics="T extends object">
	import type { Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { Icon, Users } from '#lib/icons/index.ts';
	import { createBulkSelection, type InfiniteList } from '#lib/hooks/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';

	/**
	 * PickTable: a DataTable whose rows can be ticked, with two ways to act: on the ticked rows, or on all of them
	 * (`onPick([])`). ONE piece for every "selected / all" list (the hand-over panel, the activation list); the caller
	 * supplies the wording and what acting does. Without `mayAct` it is a plain table.
	 */
	type Props = {
		list: InfiniteList<T>;
		columns: DataTableColumn<T>[];
		/** The row's id: what a tick holds and `onPick` hands back. */
		getRowId: (row: T) => string;
		/** Resets the ticked rows when the subject changes. */
		resetKey: string;
		/** Plural noun: "leads", "tasks". */
		noun: string;
		caption: string;
		rowLabel: (row: T) => string;
		empty: Snippet;
		mayAct: boolean;
		selectedLabel: (count: number) => string;
		allLabel: string;
		/** The ticked ids; empty means all. */
		onPick: (ids: string[]) => void;
		/** Disables both buttons while the action runs. */
		busy?: boolean;
	};
	let {
		list,
		columns,
		getRowId,
		resetKey,
		noun,
		caption,
		rowLabel,
		empty,
		mayAct,
		selectedLabel,
		allLabel,
		onPick,
		busy = false
	}: Props = $props();

	// keyed by `getRowId`, not by the rows' type: createBulkSelection's item type must carry an `id`, which a row of
	// any shape (`T extends object`) need not; only ids are stored, and nothing here calls its item-taking helpers
	const selection = createBulkSelection<{ id: string }>(() => resetKey);
</script>

<div class="stack stack-relaxed">
	{#if mayAct}
		<div class="cluster">
			<Button
				disabled={busy || selection.count === 0}
				onclick={() => onPick([...selection.selected])}
			>
				<Icon icon={Users} size="sm" />
				{selectedLabel(selection.count)}
			</Button>
			<Button variant="secondary" disabled={busy} onclick={() => onPick([])}>{allLabel}</Button>
		</div>
	{/if}

	<DataTable
		{columns}
		data={list.items}
		{getRowId}
		{noun}
		{caption}
		{empty}
		selection={mayAct
			? { mode: 'multi', state: selection, rowLabel: (row) => `Select ${rowLabel(row)}` }
			: undefined}
		pagination={{ mode: 'cursor', list }}
	/>
</div>
