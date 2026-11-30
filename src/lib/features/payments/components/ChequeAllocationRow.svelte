<script lang="ts">
	/**
	 * One line of "what this cheque pays": the order (its number, and its invoice once it has one, both from Go's
	 * allocation) and the amount, linked to the order for a caller who may open orders.
	 */
	import { resolve } from '$app/paths';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import type { ChequeDto } from '../schemas';

	let { allocation }: { allocation: ChequeDto['allocations'][number] } = $props();

	const href = $derived(
		session.canAny(P.ordersOrdersRead)
			? resolve('/(app)/orders/[kind=orderkind]/[[id=uuid]]', {
					kind: 'orders',
					id: allocation.order_id
				})
			: undefined
	);
</script>

<ListRow {href}>
	{#snippet title()}{allocation.order_number
			? `Order ${allocation.order_number}`
			: 'Order'}{/snippet}
	{#snippet sub()}{allocation.invoice_number
			? `Invoice ${allocation.invoice_number}`
			: 'Not invoiced yet'}{/snippet}
	{#snippet amount()}{formatMoney(allocation.amount_paise)}{/snippet}
</ListRow>
