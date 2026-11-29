<script lang="ts">
	/**
	 * One line of "what this cheque pays": the order it is allocated to (its number and where it stands, from the order
	 * itself) and the amount, linked to the order for a caller who may open orders. Go sends only the order's id with
	 * the allocation, so a caller who may not read orders sees "Order" and the amount.
	 */
	import { resolve } from '$app/paths';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { orderQuery, orderStateLabel } from '#lib/features/orders/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import type { ChequeDto } from '../schemas';

	let { allocation }: { allocation: ChequeDto['allocations'][number] } = $props();

	const canRead = $derived(session.canAny(P.ordersOrdersRead));
	const order = orderQuery(
		() => allocation.order_id,
		() => canRead
	);
	const href = $derived(
		canRead
			? resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
					kind: 'orders',
					id: allocation.order_id
				})
			: undefined
	);
</script>

<ListRow {href}>
	{#snippet title()}{order.data ? `Order ${order.data.number_display}` : 'Order'}{/snippet}
	{#snippet sub()}{order.data ? orderStateLabel(order.data.state) : ''}{/snippet}
	{#snippet amount()}{formatMoney(allocation.amount_paise)}{/snippet}
</ListRow>
