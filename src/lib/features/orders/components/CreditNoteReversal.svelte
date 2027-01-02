<script lang="ts">
	/**
	 * Taking a credit note back with a customer debit note (`orders.write_offs.approve`; on an opening bill only a
	 * LeadKart SuperAdmin, who is in the company by impersonation). Returned goods have to leave stock first, so that
	 * note waits, and says why if Inventory refused.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadReasonConfirmDialog } from '#lib/components/feedback/lazy.ts';
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { reversalAwaited } from '#lib/utils/restock-wait.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { reverseCreditNoteMutation } from '../queries';
	import type { CreditNote } from '../schemas';

	let { note, opening = false }: { note: CreditNote; opening?: boolean } = $props();

	const canReverse = $derived(
		note.kind === 'credit_note' &&
			!note.reversed &&
			session.canAny(P.ordersWriteOffsApprove) &&
			(!opening || Boolean(session.capabilities?.impersonation)) &&
			offers(session.capabilities, 'POST /v1/orders/credit-notes/{creditNoteId}/reversals')
	);
	const refused = $derived(
		note.restock?.reversal_refusal === 'stock_moved'
			? 'The credit note was not reversed: the returned goods have moved since they came back into stock.'
			: note.restock?.reversal_refusal === 'batch_not_found'
				? 'The credit note was not reversed: the returned batch no longer exists.'
				: note.restock?.reversal_refusal
					? 'The credit note was not reversed: the returned goods could not leave stock.'
					: ''
	);
	const reverse = reverseCreditNoteMutation();
	let open = $state(false);
	const submit = createCommandSubmit(reverse, () => (open ? note.id : null));
</script>

{#if reversalAwaited(note)}
	<SettlingTray
		testId="credit-note-reversal"
		moving
		stalled={false}
		canRetry={false}
		waiting="Waiting for the returned goods to leave stock."
		error={null}
		errorFallback=""
	/>
{:else if canReverse}
	{#if refused}
		<p class="text-destructive text-sm" role="status">{refused}</p>
	{/if}
	<div>
		<Button size="sm" variant="ghost" onclick={() => (open = true)}>Reverse</Button>
	</div>
	<LazyComponent
		load={loadReasonConfirmDialog}
		when={open}
		onerror={() => (open = false)}
		props={{
			open,
			onOpenChange: (o: boolean) => (open = o),
			title: `Reverse credit note ${note.number_display}?`,
			description: `A debit note is raised and the customer owes ${formatMoney(note.amount_paise)} again.`,
			variant: 'danger',
			confirmLabel: 'Reverse credit note',
			reasonLabel: 'Reason (required, audited)',
			reasonMinLength: 1,
			reasonMaxLength: 1000,
			messages: {
				failed: 'The credit note could not be reversed. Try again.',
				forbidden: opening
					? 'Only a LeadKart SuperAdmin can take back a credit note on an opening bill.'
					: "You don't have permission to reverse credit notes.",
				notFound: "This credit note isn't in your view any more.",
				conflict: 'This credit note can no longer be reversed.'
			},
			onConfirm: async (reason: string) => {
				await submit({ id: note.id, req: { reason } });
			}
		}}
	/>
{/if}
