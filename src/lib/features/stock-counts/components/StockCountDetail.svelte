<script lang="ts">
	/**
	 * One stock count in the detail pane. While it is open, `inventory.stock.manage` types each batch's quantity (saved
	 * at once, so nothing typed is lost) and sends it for approval; someone else holding `inventory.stock.approve`
	 * approves it (the stock changes then) or sends it back. A posted count is taken back by reversing it. Go decides who
	 * may.
	 */
	import { createCommandSubmit, createRowSubmit } from '#lib/api/command-submit.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ConfirmButton from '#lib/components/feedback/ConfirmButton.svelte';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import { Alert, Badge, Button, ConfirmDialog } from '#lib/components/ui/index.ts';
	import type { DataTableColumn } from '#lib/components/data/index.ts';
	import { DataTable } from '#lib/components/data/data-table/index.ts';
	import EditableCell from '#lib/components/data/EditableCell.svelte';
	import { NumberInput } from '#lib/components/form/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDateTime } from '#lib/utils/format.ts';
	import {
		approveStockCountMutation,
		cancelStockCountMutation,
		enterStockCountMutation,
		returnStockCountMutation,
		reverseStockCountMutation,
		stockCountDetailQuery,
		submitStockCountMutation
	} from '../queries';
	import type { StockCountLine } from '../schemas';
	import {
		countedOf,
		differenceText,
		expectedPacks,
		stockCountNote,
		stockCountProgress,
		stockCountState
	} from '../view-models';

	let { id }: { id: string } = $props();

	const detail = stockCountDetailQuery(() => id);
	const enter = enterStockCountMutation();
	const submit = submitStockCountMutation();
	const approve = approveStockCountMutation();
	const sendBack = returnStockCountMutation();
	const cancel = cancelStockCountMutation();
	const submitCount = createRowSubmit(submit, () => detail.data);
	const submitApprove = createRowSubmit(approve, () => detail.data);
	const submitCancel = createRowSubmit(cancel, () => detail.data);
	let returning = $state(false);
	let cancelling = $state(false);
	const reversal = reverseStockCountMutation();
	let reversing = $state(false);
	const submitReversal = createCommandSubmit(reversal, () => reversing);

	const editable = $derived(
		detail.data?.state === 'open' && session.canAny(P.inventoryStockManage)
	);

	const refused = {
		failed: 'The count could not be sent back. Try again.',
		forbidden: 'You cannot decide this count.',
		notFound: 'This count is no longer available to you.',
		conflict: 'This count has just changed. Reload it.'
	};

	const failure = $derived.by(() => {
		const err = enter.error ?? submit.error ?? approve.error ?? cancel.error;
		if (!err) return null;
		return describeError(err, {
			fallback: 'The change could not be saved. Try again.',
			status: { 403: refused.forbidden, 404: refused.notFound, 409: refused.conflict }
		});
	});

	const columns: DataTableColumn<StockCountLine>[] = [
		{ id: 'medicine', header: 'Medicine', accessor: (l) => l.product.name },
		{ id: 'batch', header: 'Batch', accessor: (l) => l.batch.number },
		{ id: 'expected', header: 'Expected', accessor: expectedPacks, align: 'end' },
		{ id: 'counted', header: 'Counted', accessor: (l) => l.counted, cell: counted, align: 'end' },
		{ id: 'difference', header: 'Difference', accessor: differenceText, cell: difference }
	];

	function save(line: StockCountLine, typed: string) {
		const packs = countedOf(typed);
		if (packs !== null) enter.mutate({ id, batchId: line.batch.id, counted: packs });
	}
</script>

{#snippet counted(line: StockCountLine)}
	{#if editable}
		<EditableCell
			label="Counted packs, {line.product.name} {line.batch.number}"
			value={line.counted === undefined ? '' : String(line.counted)}
			onSave={(typed) => save(line, typed)}
		>
			{#snippet editor({ value, set })}
				<NumberInput
					label="Counted packs"
					min={0}
					bind:value={() => countedOf(value), (n) => set(n === null ? '' : String(n))}
				/>
			{/snippet}
		</EditableCell>
	{:else}
		{line.counted ?? '—'}
	{/if}
{/snippet}

{#snippet difference(line: StockCountLine)}
	<span class="flex items-center gap-2 whitespace-nowrap">
		{differenceText(line)}
		{#if line.moved}<Badge variant="warning" size="sm">Stock moved since</Badge>{/if}
	</span>
{/snippet}

<QueryState query={detail} noun="count" notFound={refused.notFound}>
	{#snippet children(c)}
		{@const state = stockCountState(c.state)}
		{@const note = stockCountNote(c)}
		{@const manage = session.canAny(P.inventoryStockManage)}
		{@const cancellable = manage && (c.state === 'open' || c.state === 'submitted')}
		{@const submittable = manage && c.state === 'open'}
		{@const decidable =
			c.state === 'submitted' && !c.submitted_by_me && session.canAny(P.inventoryStockApprove)}
		{@const reversible = manage && c.reversible}
		<DetailPane
			testId="stock-count-detail"
			footer={cancellable || decidable || reversible ? actions : undefined}
		>
			{#snippet title()}Stock count{/snippet}
			{#snippet meta()}<p>{c.started_by_name} · {formatDateTime(c.started_at)}</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			{#if failure}
				<Alert variant="tray" tone="danger" data-testid="stock-count-error">{failure}</Alert>
			{/if}
			{#if note}
				<Alert variant="tray" tone="neutral">{note}</Alert>
			{/if}
			<p class="body-sm text-muted-foreground tabular-nums">{stockCountProgress(c)}</p>
			<DataTable
				{columns}
				data={c.lines ?? []}
				getRowId={(l) => l.batch.id}
				noun="batches"
				caption="Batches in this count"
			/>
		</DetailPane>

		{#snippet actions()}
			{#if reversible}
				<Button variant="secondary" onclick={() => (reversing = true)}>Reverse count</Button>
			{/if}
			{#if cancellable}
				<Button variant="ghost" onclick={() => (cancelling = true)}>Cancel count</Button>
			{/if}
			{#if submittable}
				<Button
					loading={submit.isPending}
					disabled={c.counted_count === 0}
					onclick={() => void submitCount({ id: c.id }).catch(() => {})}
				>
					Send for approval
				</Button>
			{/if}
			{#if decidable}
				<span class="flex gap-2">
					<Button variant="secondary" onclick={() => (returning = true)}>Send back</Button>
					<ConfirmButton
						label="Approve"
						description="The counted quantities are posted to stock. A mistake is taken back by reversing the count."
						loading={approve.isPending}
						onConfirm={() => void submitApprove({ id: c.id }).catch(() => {})}
					/>
				</span>
			{/if}
		{/snippet}

		<ReasonConfirmDialog
			bind:open={reversing}
			onOpenChange={(o) => (reversing = o)}
			title="Reverse this count"
			description="Every change the count posted is sent for approval to be undone. The count stays on record."
			confirmLabel="Reverse"
			reasonLabel="Reason (required, audited)"
			messages={{
				failed: 'The count could not be reversed. Try again.',
				forbidden: 'You cannot reverse this count.',
				notFound: refused.notFound,
				conflict: 'This count cannot be reversed now. Reload it.'
			}}
			onConfirm={async (reason) => {
				await submitReversal({ id: c.id, reason });
			}}
		/>
		<ReasonConfirmDialog
			bind:open={returning}
			onOpenChange={(o) => (returning = o)}
			title="Send back for a recount"
			description="Whoever counted sees your reason."
			confirmLabel="Send back"
			reasonLabel="What should be counted again?"
			messages={refused}
			onConfirm={async (reason) => {
				await sendBack.mutateAsync({ id: c.id, reason });
			}}
		/>
		<ConfirmDialog
			bind:open={cancelling}
			onOpenChange={(o) => (cancelling = o)}
			title="Cancel this count?"
			description="What was typed stays on record, and no stock changes."
			confirmLabel="Cancel count"
			variant="warning"
			loading={cancel.isPending}
			onConfirm={() => {
				cancelling = false;
				void submitCancel({ id: c.id }).catch(() => {});
			}}
		/>
	{/snippet}
</QueryState>
