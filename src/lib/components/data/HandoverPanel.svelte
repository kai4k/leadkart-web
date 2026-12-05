<script lang="ts" generics="T extends { id: string }">
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { Badge, Button, Card, EmptyState } from '#lib/components/ui/index.ts';
	import { Inbox, Icon, Users } from '#lib/icons/index.ts';
	import { createBulkSelection, createDialogState, type InfiniteList } from '#lib/hooks/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';

	/**
	 * HandoverPanel: what a leaver holds (leads, tasks) with what is waiting and the two ways out: reassign the
	 * ticked rows, or everything. ONE panel for every kind of work; the caller supplies the rows, the columns, the
	 * wording and the dialog (which owns the mutation). The work stays the leaver's until this is done.
	 */
	type Props = {
		list: InfiniteList<T>;
		columns: DataTableColumn<T>[];
		/** Resets the ticked rows when the member changes. */
		resetKey: string;
		/** Plural noun: "leads", "tasks". */
		noun: string;
		name: string;
		rowLabel: (row: T) => string;
		/** The waiting-on-a-new-owner card; absent while it loads or when nothing waits. */
		waiting: { headline: string; badges: Array<{ key: string; label: string }> } | null;
		mayAssign: boolean;
		/** The caller's dialog; `ids` empty means everything of the leaver. */
		dialog: Snippet<
			[{ open: boolean; onOpenChange: (o: boolean) => void; ids: readonly string[] }]
		>;
	};
	let { list, columns, resetKey, noun, name, rowLabel, waiting, mayAssign, dialog }: Props =
		$props();

	const selection = createBulkSelection<{ id: string }>(() => resetKey);
	const dialogState = createDialogState();
	/** Kept after the dialog closes, so its text does not flip while it fades out. */
	let moving = $state<string[]>([]);

	function reassign(ids: string[]) {
		moving = ids;
		dialogState.show();
	}
</script>

{#snippet empty()}
	<EmptyState
		icon={Inbox}
		title={`No ${noun} to hand over`}
		description={`${name} holds no ${noun} in your scope.`}
	/>
{/snippet}

<div class="stack stack-relaxed">
	{#if waiting}
		<Card.Root>
			<Card.Header>
				<Card.Title>{$_('common.transfer.waiting')}</Card.Title>
				<Card.Description>{waiting.headline}</Card.Description>
			</Card.Header>
			<Card.Content>
				<div class="cluster">
					{#each waiting.badges as b (b.key)}
						<Badge variant="outline">{b.label}</Badge>
					{/each}
				</div>
			</Card.Content>
		</Card.Root>
	{/if}

	{#if mayAssign}
		<div class="cluster">
			<Button disabled={selection.count === 0} onclick={() => reassign([...selection.selected])}>
				<Icon icon={Users} size="sm" />
				{$_('common.transfer.reassignSelected', {
					values: { nouns: noun, count: selection.count }
				})}
			</Button>
			<!-- named by the work it moves: the leads and the tasks panels sit on one tab -->
			<Button variant="secondary" onclick={() => reassign([])}>
				{$_('common.transfer.reassignAll', { values: { nouns: noun } })}
			</Button>
		</div>
	{/if}

	<DataTable
		{columns}
		data={list.items}
		getRowId={(row) => row.id}
		{noun}
		caption={`${noun} of ${name}`}
		{empty}
		selection={mayAssign
			? { mode: 'multi', state: selection, rowLabel: (row) => `Select ${rowLabel(row)}` }
			: undefined}
		pagination={{ mode: 'cursor', list }}
	/>
</div>

{@render dialog({
	open: dialogState.open,
	onOpenChange: dialogState.onOpenChange,
	ids: moving
})}
