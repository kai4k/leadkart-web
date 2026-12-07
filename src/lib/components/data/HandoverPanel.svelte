<script lang="ts" generics="T extends { id: string }">
	import type { Snippet } from 'svelte';
	import { _ } from 'svelte-i18n';
	import { Badge, Card, EmptyState } from '#lib/components/ui/index.ts';
	import { Inbox } from '#lib/icons/index.ts';
	import { createDialogState, type InfiniteList } from '#lib/hooks/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import PickTable from '#lib/components/data/PickTable.svelte';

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

	<!-- named by the work it moves: the leads and the tasks panels sit on one tab -->
	<PickTable
		{list}
		{columns}
		getRowId={(row) => row.id}
		{resetKey}
		{noun}
		caption={`${noun} of ${name}`}
		{rowLabel}
		{empty}
		mayAct={mayAssign}
		selectedLabel={(count) =>
			$_('common.transfer.reassignSelected', { values: { nouns: noun, count } })}
		allLabel={$_('common.transfer.reassignAll', { values: { nouns: noun } })}
		onPick={reassign}
	/>
</div>

{@render dialog({
	open: dialogState.open,
	onOpenChange: dialogState.onOpenChange,
	ids: moving
})}
