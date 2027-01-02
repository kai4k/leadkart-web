<script lang="ts">
	/**
	 * The write-offs of an order's invoice, listed beside its credit notes, and "Write off balance…" for a caller who
	 * may (Go: `orders.write_offs.manage`). A write-off is a settlement voucher (`WO-0001`), never a GST credit note.
	 * The button shows only while something is owed. One posted by mistake is reversed (`orders.write_offs.approve`),
	 * which adds a second voucher; neither row is edited.
	 */
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadReasonConfirmDialog } from '#lib/components/feedback/lazy.ts';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Button, Skeleton } from '#lib/components/ui/index.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { offers } from '#lib/api/impersonation-offered-actions.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { reverseWriteOffMutation, type writeOffsQuery } from '../queries';
	import type { WriteOff } from '../schemas';
	import WriteOffSheet from './WriteOffSheet.svelte';

	type Props = {
		orderId: string;
		query: ReturnType<typeof writeOffsQuery>;
		/** what is still owed; undefined while it is not known */
		due: number | undefined;
		canWriteOff: boolean;
	};
	let { orderId, query, due, canWriteOff }: Props = $props();

	let open = $state(false);
	const canReverse = $derived(
		session.canAny(P.ordersWriteOffsApprove) &&
			offers(
				session.capabilities,
				'POST /v1/orders/orders/{orderId}/write-offs/{writeOffId}/reversals'
			)
	);
	const reverse = reverseWriteOffMutation();
	let reversing = $state<WriteOff>();
	let reverseOpen = $state(false);
	const submitReverse = createCommandSubmit(reverse, () => (reverseOpen ? reversing?.id : null));
</script>

{#snippet rows()}
	<Skeleton class="h-10 w-full rounded-md" />
{/snippet}

{#if canWriteOff && due !== undefined && due > 0}
	<p>
		<Button size="sm" variant="secondary" onclick={() => (open = true)}>
			<Icon icon={Plus} size="xs" /> Write off balance…
		</Button>
	</p>
	<WriteOffSheet {orderId} outstandingPaise={due} bind:open onOpenChange={(o) => (open = o)} />
{/if}
<QueryState {query} noun="write-offs" skeleton={rows}>
	{#snippet children(writeOffs)}
		{#each writeOffs as w (w.id)}
			<ListRow>
				{#snippet title()}{w.reverses_id ? 'Write-off reversal' : 'Write-off'}
					{w.number_display}{/snippet}
				{#snippet sub()}{w.reason} · {formatDate(w.issued_at)}{w.reversed_by_id
						? ' · Reversed'
						: ''}{/snippet}
				{#snippet amount()}{formatMoney(w.amount_paise)}{/snippet}
				{#snippet trailing()}
					{#if canReverse && !w.reverses_id && !w.reversed_by_id}
						<Button
							size="sm"
							variant="ghost"
							onclick={() => {
								reversing = w;
								reverseOpen = true;
							}}
						>
							Reverse
						</Button>
					{/if}
				{/snippet}
			</ListRow>
		{/each}
	{/snippet}
</QueryState>

{#if reversing}
	<LazyComponent
		load={loadReasonConfirmDialog}
		when={reverseOpen}
		onerror={() => (reverseOpen = false)}
		props={{
			open: reverseOpen,
			onOpenChange: (o: boolean) => (reverseOpen = o),
			title: `Reverse write-off ${reversing.number_display}?`,
			description: `The invoice owes ${formatMoney(reversing.amount_paise)} again. Give at least 10 characters.`,
			variant: 'danger',
			confirmLabel: 'Reverse write-off',
			reasonLabel: 'Reason (required, audited)',
			reasonMinLength: 10,
			reasonMaxLength: 1000,
			messages: {
				failed: 'The write-off could not be reversed. Try again.',
				forbidden: "You don't have permission to reverse write-offs.",
				notFound: "This write-off isn't in your view any more.",
				conflict: 'This has already been reversed.'
			},
			onConfirm: async (reason: string) => {
				await submitReverse({ id: orderId, writeOffId: reversing!.id, req: { reason } });
			}
		}}
	/>
{/if}
