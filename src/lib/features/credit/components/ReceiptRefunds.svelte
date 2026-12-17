<script lang="ts">
	/**
	 * The money paid back from a receipt's account: each refund with its number, day, method and amount. An undone one is
	 * struck through with its day and reason and offers nothing; a live one offers "Undo" to whoever may record payments,
	 * which asks for a reason and puts the money back on the account.
	 */
	import { untrack } from 'svelte';
	import { loadReasonConfirmDialog } from '#lib/components/feedback/lazy.ts';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { Button } from '#lib/components/ui/index.ts';
	import { createCommandIds } from '#lib/utils/command-id.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
	import { undoRefundMutation } from '../queries';
	import { refundRows, type RefundRow } from '../view-models';
	import type { ReceiptRefundsProps } from '../lazy';

	let { refunds, canUndo }: ReceiptRefundsProps = $props();
	const rows = $derived(refundRows(refunds));

	const undo = undoRefundMutation();
	const ids = createCommandIds();
	let undoing = $state<RefundRow | null>(null);
	let undoOpen = $state(false);
	const askUndo = (row: RefundRow) => {
		undoing = row;
		undoOpen = true;
	};

	async function confirm(reason: string): Promise<void> {
		const row = untrack(() => undoing);
		if (!row) return;
		const req = { id: row.id, reason };
		await undo.mutateAsync({ ...req, commandId: ids.idFor(req) });
		ids.settled();
	}
</script>

{#if rows.length > 0}
	<section class="stack stack-tight" aria-label="Refunds" data-testid="receipt-refunds">
		<h3 class="h6">Refunds</h3>
		<ul class="m-0 flex list-none flex-col p-0">
			{#each rows as row (row.id)}
				<li
					class="border-border border-b py-2 text-sm last:border-b-0"
					data-testid="receipt-refund"
				>
					<div class="flex items-baseline justify-between gap-3">
						<span class={['min-w-0 truncate', row.undone && 'line-through']}>
							{row.number} · {paymentMethodLabel(row.method)}{row.reference
								? ` · ${row.reference}`
								: ''}
						</span>
						<span class={['shrink-0 tabular-nums', row.undone && 'line-through']}>
							{formatMoney(row.amountPaise)}
						</span>
					</div>
					<div class="text-muted-foreground text-meta flex items-center justify-between gap-3">
						<span>{formatDate(row.refundedOn)}</span>
						{#if !row.undone && canUndo}
							<Button variant="ghost" size="sm" onclick={() => askUndo(row)}>Undo</Button>
						{/if}
					</div>
					{#if row.undone}
						<p class="text-muted-foreground text-meta">
							Undone {formatDate(row.undone.on)}{row.undone.reason ? `: ${row.undone.reason}` : ''}
						</p>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{/if}

{#if undoing}
	<LazyComponent
		load={loadReasonConfirmDialog}
		when={undoOpen}
		onerror={() => (undoOpen = false)}
		props={{
			open: undoOpen,
			onOpenChange: (o: boolean) => (undoOpen = o),
			title: 'Undo this refund?',
			description: `${formatMoney(undoing.amountPaise)} goes back on the customer's account.`,
			variant: 'danger',
			confirmLabel: 'Undo refund',
			reasonLabel: 'Reason (required, audited)',
			reasonMaxLength: 500,
			messages: {
				failed: 'This could not be undone. Try again.',
				forbidden: "You don't have permission to undo this.",
				notFound: "This isn't in your view any more.",
				conflict: 'This has already been undone, or cannot be.'
			},
			onConfirm: confirm
		}}
	/>
{/if}
