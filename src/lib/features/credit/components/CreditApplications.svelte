<script lang="ts">
	/**
	 * What was set against what, on a record that is a credit's source or a bill's target: each application with the
	 * other document (a link), the amount, the day and who did it. An application that was undone stays, struck through,
	 * with its day and reason; a reversal is no line of its own. "Undo" asks for a reason, and the bill owes the amount
	 * again. A reader who may not record sees the list and no action.
	 */
	import { untrack } from 'svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadReasonConfirmDialog } from '#lib/components/feedback/lazy.ts';
	import PagedList from '#lib/components/data/PagedList.svelte';
	import { toast } from '#lib/components/ui/index.ts';
	import { codeCopy } from '#lib/api/code-copy.ts';
	import { isApiError } from '#lib/api/errors.ts';
	import { attributionName, memberNamesQuery } from '#lib/features/users/index.ts';
	import { createCommandIds } from '#lib/utils/command-id.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import ApplicationRows from './ApplicationRows.svelte';
	import { applicationsList, reverseApplicationMutation } from '../queries';
	import { applicationRows, authorsOf, showsFor, type ApplicationRow } from '../view-models';
	import type { CreditApplicationsProps } from '../lazy';

	let { side: sideProp, filter, heading, emptyText, canUndo }: CreditApplicationsProps = $props();
	// a component of one side for its whole life: its queries and mutations are made once, for that side
	const side = untrack(() => sideProp);

	const list = applicationsList(side, () => filter);
	const names = memberNamesQuery(() => authorsOf(list.items));
	const rows = $derived(
		applicationRows(list.items, (id) => attributionName(names.data ?? new Map(), id))
	);
	const shows = $derived(showsFor(filter));
	const undo = reverseApplicationMutation(side);
	// one id per undo: pressed again after a lost answer it is carried out once, another application is a new command
	const ids = createCommandIds();

	let undoing = $state<ApplicationRow | null>(null);
	let undoOpen = $state(false);
	const askUndo = (row: ApplicationRow) => {
		undoing = row;
		undoOpen = true;
	};

	async function confirm(reason: string): Promise<void> {
		const row = untrack(() => undoing);
		if (!row) return;
		try {
			const req = { id: row.id, reason };
			await undo.mutateAsync({ ...req, commandId: ids.idFor(req) });
			ids.settled();
		} catch (e) {
			// undone meanwhile: nothing to ask again, the lists are read again and the line shows it
			if (isApiError(e) && e.code === 'already_reversed') {
				toast.info(codeCopy('already_reversed') ?? 'This was already undone.');
				return;
			}
			throw e;
		}
	}
</script>

<section class="stack stack-tight" aria-label={heading} data-testid="credit-applications">
	<h3 class="h6">{heading}</h3>
	<PagedList
		{list}
		noun="applications of credit"
		empty={{
			title: 'Nothing yet',
			description: emptyText ?? 'Credit set against a bill is listed here.'
		}}
		rowKey={(i) => i.id}
		body={rowsBody}
	/>
</section>

{#snippet rowsBody()}
	<ApplicationRows {side} {rows} {shows} {canUndo} onUndo={askUndo} />
{/snippet}

{#if undoing}
	<LazyComponent
		load={loadReasonConfirmDialog}
		when={undoOpen}
		onerror={() => (undoOpen = false)}
		props={{
			open: undoOpen,
			onOpenChange: (o: boolean) => (undoOpen = o),
			title: 'Undo this?',
			description: `The bill will owe ${formatMoney(undoing.amountPaise)} again.`,
			variant: 'danger',
			confirmLabel: 'Undo',
			reasonLabel: 'Reason (required, audited)',
			reasonMaxLength: 500,
			messages: {
				failed: 'This could not be undone. Try again.',
				forbidden: "You don't have permission to undo this.",
				notFound: "This isn't in your view any more.",
				conflict: 'This has already moved on, so it cannot be undone now.'
			},
			onConfirm: confirm
		}}
	/>
{/if}
