<script lang="ts" generics="Result, Row">
	import { _ } from 'svelte-i18n';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { movedBeforeError } from '#lib/api/bulk-transfer.ts';
	import { describeError } from '#lib/api/errors.ts';
	import { partialTransferSummary, type TransferSummary } from '#lib/utils/transfer-summary.ts';
	import TransferDialog from './TransferDialog.svelte';
	import type { HandoverConfig } from './handover-config.ts';

	/**
	 * HandoverDialog: give a leaver's work (leads, tasks) to a new owner. ONE dialog for every kind: the config says
	 * which noun, which mutation and which member search. `ids` empty = everything of the leaver (Go moves it in
	 * batches). A run that stops part-way after some batches committed still ends on a summary that says how many
	 * moved, and the mutation has already re-read the lists.
	 */
	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		config: HandoverConfig<Result, Row>;
		/** The leaver whose work moves. */
		fromMembershipId: string;
		fromName: string;
		/** Ticked records; empty = everything of the leaver. */
		ids: readonly string[];
		/** The rows on screen, to name a skipped record. */
		rows: ReadonlyArray<Row>;
	};
	let {
		open = $bindable(false),
		onOpenChange,
		config,
		fromMembershipId,
		fromName,
		ids,
		rows
	}: Props = $props();

	// `config` is a module constant of the feature: its factories run once, while this component initialises.
	// svelte-ignore state_referenced_locally
	const { noun, formId, errorLines, useMutation, usePicker, summarise } = config;
	const mutation = useMutation();
	// The component outlives the surface: detach the observer when it opens or closes, so a late failure toasts.
	useResetOnChange(() => open, mutation);
	const picker = usePicker();

	async function onSubmit(values: { to: string; reason: string }): Promise<TransferSummary> {
		try {
			const result = await mutation.mutateAsync(
				ids.length > 0
					? { to: values.to, reason: values.reason, ids }
					: { to: values.to, reason: values.reason, from: fromMembershipId }
			);
			return summarise(result, rows);
		} catch (error) {
			const moved = movedBeforeError(error);
			if (moved === 0) throw error;
			return partialTransferSummary(moved, noun, describeError(error));
		}
	}

	// English only (L46): the noun is an English word passed as an argument; a second locale makes it a key
	const words = $derived({
		noun: noun.one,
		nouns: noun.other,
		name: fromName,
		scope: ids.length === 0 ? 'all' : 'selected',
		count: ids.length
	});
</script>

<TransferDialog
	bind:open
	{onOpenChange}
	title={$_('common.transfer.handover.title', { values: words })}
	description={$_('common.transfer.handover.description', { values: words })}
	submitLabel={$_('common.transfer.submit')}
	{formId}
	{errorLines}
	{picker}
	{onSubmit}
/>
