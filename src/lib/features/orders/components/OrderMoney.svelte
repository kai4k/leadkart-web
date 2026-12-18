<script lang="ts">
	/**
	 * What came in for an order and what is owed on it: the customer's receipts for it (the token among them, each
	 * opening its record in Payments), the receipts that are still waiting, then the order's own payment rows (cheque
	 * money, refunds, a cheque returned, money kept as an advance). While the order waits for its token, the invoice's
	 * balance or its money's settlement, the figures are not said: an amount shown before the event lands would read as
	 * final. The page owns the dialogs; this section asks for them.
	 */
	import { resolve } from '$app/paths';
	import { SvelteMap } from 'svelte/reactivity';
	import SettlingTray from '#lib/components/feedback/SettlingTray.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import InfiniteListFooter from '#lib/components/data/InfiniteListFooter.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Alert, Badge, Button, Skeleton } from '#lib/components/ui/index.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import {
		earmarkText,
		receiptState,
		receiptsList,
		retryReceiptMutation
	} from '#lib/features/credit/index.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { formatDate, formatDateTime, formatMoney } from '#lib/utils/format.ts';
	import { paymentMethodLabel } from '#lib/utils/payment-method.ts';
	import type { paymentsQuery } from '../queries';
	import type { OrderDto } from '../schemas';
	import { chargesNote, paymentKindLabel } from '../view-models';

	type Props = {
		order: OrderDto;
		payments: ReturnType<typeof paymentsQuery>;
		/** what has been paid and what is due, Go's figures (`undefined`: this caller cannot know) */
		paid: number | undefined;
		due: number | undefined;
		/** the figures are not final: the order still waits for an event that moves them */
		waiting: boolean;
		/** what an invoice holds beyond its bill, to pay back */
		overpaid: number;
		/** the order is invoiced and still owes: the balance can be received */
		canReceiveBalance: boolean;
		canRecord: boolean;
		onRefund: () => void;
		onReceiveBalance: () => void;
	};
	let {
		order,
		payments,
		paid,
		due,
		waiting,
		overpaid,
		canReceiveBalance,
		canRecord,
		onRefund,
		onReceiveBalance
	}: Props = $props();

	const receipts = receiptsList(() => ({ sort: 'date:desc', order_id: order.id }));
	const again = retryReceiptMutation();
	// one submitter per waiting receipt: another receipt's answer never drops this one's id
	const submits = new SvelteMap<string, (req: { id: string }) => Promise<unknown>>();
	async function tryAgain(receiptId: string) {
		let submit = submits.get(receiptId);
		if (!submit) {
			submit = createCommandSubmit(again);
			submits.set(receiptId, submit);
		}
		try {
			await submit({ id: receiptId });
		} catch {
			/* said under the list by the mutation's error */
		}
	}
	const receiptPath = (receiptId: string) =>
		resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view: 'receipts', id: receiptId });
</script>

{#snippet rows()}
	<Skeleton class="h-10 w-full rounded-md" />
{/snippet}

<section class="stack stack-tight" aria-label="Payments" data-testid="order-payments">
	<div class="flex items-center gap-2">
		<h3 class="h6 flex-1">Payments</h3>
		{#if waiting}
			<span class="text-muted-foreground text-meta" data-testid="order-paid-waiting">
				Figures update when the order has caught up
			</span>
		{:else if payments.data && paid !== undefined}
			<span class="text-muted-foreground text-meta" data-testid="order-paid">
				Paid {formatMoney(paid)}{due === undefined
					? ''
					: ` · Due ${formatMoney(due)}${chargesNote(order.receivable)}`}
			</span>
		{/if}
		{#if canRecord && overpaid > 0}
			<Button size="sm" variant="secondary" onclick={onRefund}>Refund</Button>
		{/if}
		{#if canRecord && canReceiveBalance}
			<Button size="sm" variant="secondary" onclick={onReceiveBalance}>
				<Icon icon={Plus} size="xs" /> Record receipt
			</Button>
		{/if}
	</div>

	{#each receipts.items as r (r.id)}
		<ListRow href={receiptPath(r.id)}>
			{#snippet title()}{r.number} · {paymentMethodLabel(r.method)}{/snippet}
			{#snippet sub()}{formatDate(r.received_on)}{earmarkText(r)
					? ` · ${earmarkText(r)}`
					: ''}{/snippet}
			{#snippet amount()}
				<span class="flex flex-col items-end gap-0.5">
					<span>{formatMoney(r.amount_paise)}</span>
					<Badge variant={receiptState(r).variant} size="sm">{receiptState(r).label}</Badge>
				</span>
			{/snippet}
		</ListRow>
	{/each}
	<!-- kept while there are receipts: the footer keeps focus when the last page lands and its button goes -->
	{#if receipts.items.length > 0 || receipts.hasNextPage}
		<InfiniteListFooter list={receipts} />
	{/if}

	{#each order.stalled_receipts ?? [] as s (s.receipt_id)}
		<ListRow>
			{#snippet title()}{s.number} · still waiting since {formatDateTime(s.waiting_since)}{/snippet}
			{#snippet trailing()}
				{#if canRecord}
					<Button
						size="sm"
						variant="secondary"
						loading={again.isPending}
						onclick={() => tryAgain(s.receipt_id)}
					>
						Try again
					</Button>
				{/if}
			{/snippet}
		</ListRow>
	{/each}

	<SettlingTray
		testId="order-receipt-retry"
		error={again.error}
		errorFallback="The receipt could not be sent again. Try again."
	/>

	{#each order.receipt_effects ?? [] as e (e.receipt_id)}
		<Alert variant="tray" tone="warning" role="note" data-testid="order-receipt-effect">
			<Button variant="link" size="sm" href={receiptPath(e.receipt_id)}>
				{e.receipt_number}
			</Button> was cancelled on {formatDate(e.occurred_at)}, but this order did not follow.
		</Alert>
	{/each}

	<QueryState query={payments} noun="payments" skeleton={rows}>
		{#snippet children(received)}
			{#each received as p (p.id)}
				<ListRow>
					{#snippet title()}{paymentKindLabel(p.kind)} · {paymentMethodLabel(p.method)}{/snippet}
					{#snippet sub()}{formatDateTime(p.received_at)}{p.external_reference
							? ` · ${p.external_reference}`
							: ''}{/snippet}
					{#snippet amount()}{formatMoney(p.amount_paise)}{/snippet}
				</ListRow>
			{:else}
				{#if receipts.state === 'empty' && !order.stalled_receipts?.length}
					<p class="text-muted-foreground text-sm">Nothing received yet.</p>
				{/if}
			{/each}
		{/snippet}
	</QueryState>
</section>
