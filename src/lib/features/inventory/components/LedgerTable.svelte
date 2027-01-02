<script lang="ts" generics="T extends Movement & { batch_number?: string }">
	/**
	 * The stock ledger as a table, newest first: when, what happened (with who did it and why) and the change with
	 * the stock left on the batch. One component serves a product's whole ledger (`showBatch`: each line names its
	 * batch) and a single batch's. The ledger is append-only: a line made in error is reversed by a new one.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import RowActionsMenu from '#lib/components/data/RowActionsMenu.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { Badge, EmptyState } from '#lib/components/ui/index.ts';
	import { ScrollText, RotateCcw } from '#lib/icons/index.ts';
	import type { InfiniteList } from '#lib/hooks/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import { reverseMovementMutation } from '../queries';
	import type { Movement } from '../schemas';
	import { movementLine, type MovementLineVm } from '../view-models';

	type Props = { list: InfiniteList<T>; showBatch?: boolean; caption: string };
	let { list, showBatch = false, caption }: Props = $props();

	const names = memberNamesQuery(() =>
		list.items.flatMap((m) => (m.actor_membership_id ? [m.actor_membership_id] : []))
	);
	// one view-model per loaded movement, built once per change of the list or the names
	const lines = $derived(
		new Map(
			list.items.map((m) => [
				m.id,
				movementLine(m, (id) => attributionName(names.data ?? new Map(), id))
			])
		)
	);
	const lineOf = (m: T): MovementLineVm => lines.get(m.id) ?? movementLine(m, () => '—');

	const reversal = reverseMovementMutation();
	let reversing = $state<T | null>(null);
	const submitReversal = createCommandSubmit(reversal, () => reversing !== null);

	const columns: DataTableColumn<T>[] = [
		{ id: 'at', header: 'When', accessor: (m) => formatDateTime(m.occurred_at), primary: true },
		{ id: 'what', header: 'What', cell: what },
		{
			id: 'change',
			header: 'Change',
			accessor: (m) => lineOf(m).change,
			align: 'end',
			class: 'tabular-nums'
		},
		{
			id: 'after',
			header: 'Left',
			accessor: (m) => lineOf(m).after,
			align: 'end',
			class: 'tabular-nums'
		}
	];
</script>

{#snippet what(m: T)}
	{@const line = lineOf(m)}
	<div class="flex flex-col gap-0.5">
		<span class="flex flex-wrap items-center gap-1">
			<Badge variant={line.variant} size="sm">{line.label}</Badge>
			{#if showBatch && line.batchNumber}<span class="font-mono text-xs">
					{line.batchNumber}
				</span>{/if}
		</span>
		<span class="text-muted-foreground text-meta">{line.reason} · {line.by}</span>
	</div>
{/snippet}

{#snippet rowActions(m: T)}
	{#if m.reversible}
		<RowActionsMenu
			label={`${lineOf(m).label} ${lineOf(m).change}`}
			actions={[
				{ id: 'reverse', label: 'Reverse', icon: RotateCcw, onSelect: () => (reversing = m) }
			]}
		/>
	{/if}
{/snippet}

{#snippet empty()}
	<EmptyState
		icon={ScrollText}
		title="No stock changes yet"
		description="Each change appears here."
	/>
{/snippet}

<DataTable
	{columns}
	data={list.items}
	getRowId={(m) => m.id}
	noun="stock changes"
	{caption}
	{empty}
	pagination={{ mode: 'cursor', list }}
	rowActions={session.canAny(P.inventoryStockManage) ? rowActions : undefined}
/>

<ReasonConfirmDialog
	open={reversing !== null}
	onOpenChange={(o) => {
		if (!o) reversing = null;
	}}
	title="Reverse this stock change"
	description="A new line undoes it and both stay on record. Where the change needed approval, so does its reversal."
	confirmLabel="Reverse"
	reasonLabel="Reason (required, audited)"
	messages={{
		failed: 'The change could not be reversed. Try again.',
		forbidden: 'You cannot reverse stock changes.',
		notFound: 'This stock change is no longer available to you.',
		conflict: 'This change cannot be reversed now. Reload the ledger.'
	}}
	onConfirm={async (reason) => {
		if (reversing) await submitReversal({ movementId: reversing.id, reason });
	}}
/>
