<script lang="ts">
	/**
	 * How a cancelled order's money ended: what was kept as an advance for the customer and what was refunded; or, when it
	 * did not move, why (Go's reason, in words) and where to finish by hand; and a warning when the bank returned money
	 * after the order was settled. A settlement still on its way is the order's wait tray, not this.
	 */
	import { resolve } from '$app/paths';
	import LinkedRecords from '#lib/components/data/LinkedRecords.svelte';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import type { OrderDto } from '../schemas';
	import { SETTLEMENT_FAILURE_TEXT } from '../view-models';

	let { order }: { order: Pick<OrderDto, 'customer_lead_id' | 'cancellation'> } = $props();

	const c = $derived(order.cancellation);
	const where = (view: 'customers' | 'receipts', id: string) =>
		resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', { view, id });
	const canSeeMoney = $derived(session.canAny(P.ordersPaymentsRead));
</script>

{#if c && c.settlement === 'settled'}
	{#if c.kept_paise > 0 || c.refunded_paise > 0}
		<Alert variant="tray" tone="info" role="note" data-testid="order-settlement">
			{#if c.kept_paise > 0}
				<p>{formatMoney(c.kept_paise)} kept as an advance for the customer.</p>
			{/if}
			{#if c.refunded_paise > 0}
				<p>{formatMoney(c.refunded_paise)} refunded.</p>
			{/if}
		</Alert>
	{/if}
{:else if c && c.settlement === 'failed'}
	<Alert variant="tray" tone="danger" data-testid="order-settlement-failed">
		The order is cancelled, but the money did not move{c.failure_reason
			? `: ${SETTLEMENT_FAILURE_TEXT[c.failure_reason] ?? 'it could not be done'}`
			: ''}. Refund it or use it by hand.
	</Alert>
	{#if canSeeMoney && session.canAny(P.crmLeadsRead, P.ordersPaymentsRead)}
		<LinkedRecords
			label="Finish it from"
			items={[
				{
					href: where('customers', order.customer_lead_id),
					label: "The customer's credit",
					app: 'payments' as const
				}
			]}
		/>
	{/if}
{/if}
{#if c?.returned_after_settlement_paise}
	<Alert variant="tray" tone="warning" data-testid="order-returned-after">
		The bank returned {formatMoney(c.returned_after_settlement_paise)} after this order was settled.
		{#if c.transfer_receipt_id && canSeeMoney}
			<Button variant="link" size="sm" href={where('receipts', c.transfer_receipt_id)}>
				Open the advance
			</Button>
		{/if}
	</Alert>
{/if}
