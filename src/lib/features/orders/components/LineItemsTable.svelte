<script lang="ts">
	/** The lines of an order, a quotation or an invoice: what, how many, at what price, and the GST on it. */
	import * as Table from '#lib/components/ui/table/index.ts';
	import { formatBps, formatMoney } from '#lib/utils/format.ts';
	import { lineTotals, type Totals } from '../view-models';
	import type { LineItem } from '../schemas';

	/** `totals` are Go's own figures when the record has them; a quote adds its lines up here. */
	let {
		items,
		caption,
		totals: given
	}: { items: LineItem[]; caption: string; totals?: Totals } = $props();
	const totals = $derived(given ?? lineTotals(items));
</script>

<Table.Root data-testid="line-items">
	<Table.Caption class="sr-only">{caption}</Table.Caption>
	<Table.Header>
		<Table.Row>
			<Table.Head>Item</Table.Head>
			<Table.Head class="text-end">Qty</Table.Head>
			<Table.Head class="text-end">Price</Table.Head>
			<Table.Head class="text-end">GST</Table.Head>
			<Table.Head class="text-end">Amount</Table.Head>
		</Table.Row>
	</Table.Header>
	<Table.Body>
		<!-- keyed by position: Go lets a record carry two lines of the same product -->
		{#each items as item, i (i)}
			<Table.Row>
				<Table.Cell>
					<span class="block font-medium">{item.description ?? item.sku}</span>
					<span class="text-muted-foreground text-meta">{item.sku}</span>
				</Table.Cell>
				<Table.Cell class="text-end tabular-nums">{item.quantity}</Table.Cell>
				<Table.Cell class="text-end tabular-nums">{formatMoney(item.unit_sale_paise)}</Table.Cell>
				<Table.Cell class="text-end tabular-nums">{formatBps(item.gst_rate_bps)}</Table.Cell>
				<Table.Cell class="text-end tabular-nums"
					>{formatMoney(item.quantity * item.unit_sale_paise)}</Table.Cell
				>
			</Table.Row>
		{/each}
	</Table.Body>
	<Table.Footer>
		<Table.Row>
			<Table.Cell colspan={4} class="text-end">Subtotal</Table.Cell>
			<Table.Cell class="text-end tabular-nums">{formatMoney(totals.subtotal_paise)}</Table.Cell>
		</Table.Row>
		<Table.Row>
			<Table.Cell colspan={4} class="text-end">GST</Table.Cell>
			<Table.Cell class="text-end tabular-nums">{formatMoney(totals.tax_paise)}</Table.Cell>
		</Table.Row>
		<Table.Row>
			<Table.Cell colspan={4} class="text-end font-semibold">Total</Table.Cell>
			<Table.Cell class="text-end font-semibold tabular-nums"
				>{formatMoney(totals.grand_total_paise)}</Table.Cell
			>
		</Table.Row>
	</Table.Footer>
</Table.Root>
