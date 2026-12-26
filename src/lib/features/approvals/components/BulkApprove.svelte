<script lang="ts">
	/**
	 * Approving the ticked discounts or write-offs at once: one confirm with an optional note, and, when Go refused
	 * some of them, the count and each refused request with why.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { ReasonConfirmDialog } from '#lib/components/feedback/index.ts';
	import TransferResult from '#lib/components/data/TransferResult.svelte';
	import { Dialog } from '#lib/components/ui/index.ts';
	import type { TransferSummary } from '#lib/utils/transfer-summary.ts';
	import { bulkApproveMutation } from '../queries';
	import type { Approval, BulkApproveResult } from '../schemas';
	import { bulkApproveSummary } from '../bulk-actions';
	import { approvalRow } from '../view-models';

	type Props = {
		/** the requests being approved, as ticked when the confirm opened; empty while it is shut */
		requests: readonly Approval[];
		onClose: () => void;
		onApproved: (result: BulkApproveResult) => void;
	};
	let { requests, onClose, onApproved }: Props = $props();

	const approve = bulkApproveMutation();
	const submit = createCommandSubmit(approve, () => requests.length > 0);
	let summary = $state.raw<TransferSummary>();

	const confirm = async (note: string) => {
		// named before the send: the refetch that follows may drop the rows
		const names = new Map(requests.map((r) => [r.id, approvalRow(r).title]));
		const result = await submit({ ids: requests.map((r) => r.id), note });
		onApproved(result);
		if (result.skipped.length > 0) {
			summary = bulkApproveSummary(result, (id) => names.get(id) ?? 'Request');
		}
	};
</script>

<ReasonConfirmDialog
	open={requests.length > 0}
	onOpenChange={(open) => !open && onClose()}
	title={`Approve ${requests.length} ${requests.length === 1 ? 'request' : 'requests'}?`}
	description="Each one is approved under the same rules as approving it alone."
	variant="info"
	confirmLabel="Approve"
	reasonLabel="Note (optional)"
	reasonRequired={false}
	reasonMaxLength={500}
	reasonMaxBytes={1000}
	messages={{
		failed: 'The requests could not be approved. Try again.',
		forbidden: 'You may not approve these requests.',
		notFound: 'These requests are no longer there.'
	}}
	onConfirm={confirm}
/>

<Dialog.Root open={summary !== undefined} onOpenChange={(open) => !open && (summary = undefined)}>
	<Dialog.Content size="md">
		<Dialog.Header>
			<Dialog.Title>Bulk approval</Dialog.Title>
			<Dialog.Description>Some requests were not approved.</Dialog.Description>
		</Dialog.Header>
		<Dialog.Body>
			{#if summary}
				<TransferResult {summary} onDone={() => (summary = undefined)} />
			{/if}
		</Dialog.Body>
	</Dialog.Content>
</Dialog.Root>
