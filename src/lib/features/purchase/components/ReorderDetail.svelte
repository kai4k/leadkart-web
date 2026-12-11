<script lang="ts">
	/**
	 * One item under its reorder level: how much is on hand, what the level is, what is already on order and how much
	 * takes it back to its level, with the supplier, rate and date of the last purchase. Whoever may manage orders starts
	 * the order from here: its supplier is the last one, its line the suggested quantity at the last rate, all of it
	 * still to be checked and typed over in the order form.
	 */
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { ResolvedPathname } from '$app/types';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import {
		Badge,
		Button,
		DescriptionList,
		type DescriptionItem
	} from '#lib/components/ui/index.ts';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { reorderQuery } from '../queries';
	import type { ReorderSuggestion } from '../schemas';
	import { reorderLineForm } from '../view-models';

	let { id }: { id: string } = $props();

	const query = reorderQuery(() => id);
	const order = createDialogState();
	const mayOrder = $derived(session.canAny(P.purchaseOrdersManage));

	const facts = (r: ReorderSuggestion): DescriptionItem[] => [
		{ label: 'Kind', value: r.kind === 'material' ? 'Packing material' : 'Medicine' },
		{ label: 'On hand', value: r.on_hand.toLocaleString('en-IN') },
		{ label: 'Reorder level', value: r.reorder_level.toLocaleString('en-IN') },
		{ label: 'Already on order', value: r.on_order.toLocaleString('en-IN') },
		{ label: 'Buy', value: r.suggested_qty.toLocaleString('en-IN') },
		{ label: 'Last supplier', value: r.last_supplier_name ?? 'None yet' },
		{
			label: 'Last rate',
			value: r.last_rate_paise === undefined ? null : formatMoney(r.last_rate_paise)
		},
		{
			label: 'Last received',
			value: r.last_received_on ? formatDate(r.last_received_on) : null
		}
	];

	function created(orderId: string) {
		// not-a-guard: opens the order that was just made
		void goto(resolve('/(app)/purchase/orders/[[id=uuid]]', { id: orderId }) as ResolvedPathname);
	}
</script>

<QueryState
	{query}
	noun="reorder suggestion"
	notFound="This item is not under its reorder level any more."
>
	{#snippet children(r)}
		{#if r}
			<DetailPane testId="reorder-detail" footer={mayOrder ? reorderFooter : undefined}>
				{#snippet title()}{r.name}{/snippet}
				{#snippet meta()}<p>Reorder suggestion</p>{/snippet}
				{#snippet badge()}<Badge variant="warning">Buy {r.suggested_qty}</Badge>{/snippet}
				<DescriptionList items={facts(r)} />
			</DetailPane>

			{#snippet reorderFooter()}
				<Button onclick={() => order.show()}>Make an order</Button>
			{/snippet}

			<LazyComponent
				load={() => import('./OrderFormSheet.svelte')}
				when={order.open}
				onerror={() => (order.open = false)}
				props={{
					open: order.open,
					onOpenChange: order.onOpenChange,
					start: { supplier_id: r.last_supplier_id ?? '', lines: [reorderLineForm(r)] },
					onCreated: created
				}}
			/>
		{:else}
			<p class="text-muted-foreground p-4 text-sm">
				This item is not under its reorder level any more.
			</p>
		{/if}
	{/snippet}
</QueryState>
