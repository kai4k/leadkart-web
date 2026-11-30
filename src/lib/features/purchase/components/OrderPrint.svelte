<script lang="ts">
	/**
	 * The purchase order as the supplier receives it, on paper: the number, the date and when it is wanted, the supplier,
	 * every line with its rate and GST, and the value. It is on the page but hidden (`data-print-document`) until the
	 * browser prints, when it is the whole page (print.css). Printing is the browser's: Save as PDF is its own choice.
	 */
	import LinesTable from '#lib/components/data/LinesTable.svelte';
	import { formatDate } from '#lib/utils/format.ts';
	import { portal } from '#lib/utils/portal.ts';
	import type { PurchaseOrderDto } from '../schemas';
	import { orderPrintFooter, orderPrintRows, ORDER_PRINT_COLUMNS } from '../view-models';

	let { order }: { order: PurchaseOrderDto } = $props();
</script>

<article {@attach portal} data-print-document data-testid="purchase-order-print" class="stack p-4">
	<header class="stack stack-tight">
		<!-- not an h1: the page has its own, and this document is out of sight until it is printed -->
		<h2 class="h3">Purchase order {order.number}</h2>
		<p class="text-sm">
			Date {formatDate(order.created_at)}{order.expected_on
				? ` · Wanted by ${formatDate(order.expected_on)}`
				: ''}
		</p>
		<p class="text-sm"><span class="font-semibold">To:</span> {order.supplier_name}</p>
	</header>

	<LinesTable
		heading="Items ordered"
		testId="purchase-order-print-lines"
		columns={ORDER_PRINT_COLUMNS}
		rows={orderPrintRows(order)}
		footer={orderPrintFooter(order)}
	/>

	{#if order.notes}
		<section class="stack stack-tight">
			<h2 class="h6">Notes</h2>
			<p class="text-sm whitespace-pre-line">{order.notes}</p>
		</section>
	{/if}

	<p class="text-meta">
		Please quote {order.number} on your delivery challan and your invoice. Free units are supplied in
		addition to the quantity ordered.
	</p>
</article>
