<script lang="ts">
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import TransferDialog from '#lib/components/data/TransferDialog.svelte';
	import { createMemberPicker } from '#lib/features/users/index.ts';
	import { bulkAssignMutation } from '../queries';
	import { bulkAssignSummary, type BulkAssignSummary } from '../view-models';
	import type { HandoverLead } from '../schemas';

	/**
	 * HandoverDialog: give a leaver's leads to a new owner (ADR 0076 L6). Either the leads the person ticked
	 * (`leadIds`) or everything of the leaver (`leadIds` empty: Go moves it in batches). The dialog itself is the
	 * shared `TransferDialog`; this is the lead wording and the lead mutation.
	 */
	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** The leaver whose leads move. */
		fromMembershipId: string;
		fromName: string;
		/** Ticked leads; empty = every lead of the leaver. */
		leadIds: readonly string[];
		/** The rows on screen, to name a skipped lead. */
		rows: ReadonlyArray<HandoverLead>;
	};
	let {
		open = $bindable(false),
		onOpenChange,
		fromMembershipId,
		fromName,
		leadIds,
		rows
	}: Props = $props();

	const mutation = bulkAssignMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);
	const picker = createMemberPicker();

	async function onSubmit(values: { to: string; reason: string }): Promise<BulkAssignSummary> {
		const result = await mutation.mutateAsync(
			leadIds.length > 0
				? { to: values.to, reason: values.reason, leadIds }
				: { to: values.to, reason: values.reason, from: fromMembershipId }
		);
		return bulkAssignSummary(result, rows);
	}

	const what = $derived(
		leadIds.length === 0
			? `every lead of ${fromName}`
			: `${leadIds.length} selected ${leadIds.length === 1 ? 'lead' : 'leads'} of ${fromName}`
	);
</script>

<TransferDialog
	bind:open
	{onOpenChange}
	title="Reassign leads"
	description={`Give ${what} to a new owner. Each lead keeps its history, and the move is recorded.`}
	submitLabel="Reassign"
	formId="handover-form"
	errorLines={{
		403: "You don't have permission to reassign these leads.",
		404: 'These leads could not be found.'
	}}
	{picker}
	{onSubmit}
/>
