<script lang="ts">
	/**
	 * The lines of a quote: add a product (typeahead over the catalogue), set quantity and price per unit in rupees,
	 * remove a line. The price starts at the product's default sale rate. The totals under it are a preview; Go's
	 * figures on the saved quote are the truth.
	 */
	import { Combobox, NumberInput } from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { Icon, X } from '#lib/icons/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees } from '#lib/utils/money.ts';
	import { searchReady } from '#lib/utils/search-text.ts';
	import { productSearchQuery, type ProductHit } from '../queries';
	import type { QuotationLineForm } from '../schemas';
	import { lineFormToItem, lineTotals } from '../view-models';

	type Props = { lines: QuotationLineForm[]; error?: string | null };
	let { lines = $bindable(), error }: Props = $props();

	let typed = $state('');
	const search = productSearchQuery(() => typed);
	const hits = $derived(search.data ?? []);
	const options = $derived(
		hits.map((p) => ({
			value: p.id,
			label: p.name,
			description: `${p.sku} · ${p.pack_size} · ${formatMoney(p.default_sale_rate_paise)}`
		}))
	);
	const totals = $derived(lineTotals(lines.map(lineFormToItem)));

	function add(productId: string) {
		const p: ProductHit | undefined = hits.find((h) => h.id === productId);
		if (!p || lines.some((l) => l.product_id === p.id)) return;
		lines = [
			...lines,
			{
				product_id: p.id,
				sku: p.sku,
				description: p.name,
				quantity: 1,
				unit_sale_rupees: paiseToRupees(p.default_sale_rate_paise),
				unit_mrp_rupees: undefined,
				gst_rate_bps: p.gst_rate_bps
			}
		];
		typed = '';
	}
</script>

<div class="stack" data-testid="quote-lines">
	<Combobox
		label="Add a product"
		placeholder="Search by name or SKU"
		{options}
		value=""
		onValueChange={add}
		onInput={(q) => (typed = q)}
		loading={search.isFetching}
		emptyState={searchReady(typed) ? 'No product matches' : 'Type at least two characters'}
		{error}
	/>
	{#if search.isError}
		<Alert variant="destructive">The product search could not be completed. Try again.</Alert>
	{/if}

	{#each lines as line, i (line.product_id)}
		<div
			class="material-tray rounded-control grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 p-3"
		>
			<div class="min-w-0">
				<p class="truncate text-sm font-medium">{line.description ?? line.sku}</p>
				<p class="text-muted-foreground text-meta">{line.sku}</p>
			</div>
			<Button
				variant="ghost"
				size="sm"
				aria-label="Remove {line.description ?? line.sku}"
				onclick={() => (lines = lines.filter((_, j) => j !== i))}
			>
				<Icon icon={X} size="xs" />
			</Button>
			<div class="col-span-2 grid grid-cols-2 gap-3">
				<NumberInput
					label="Quantity"
					min={1}
					precision={0}
					bind:value={() => line.quantity, (v) => (lines[i].quantity = v ?? 1)}
				/>
				<NumberInput
					label="Price per unit"
					prefix="₹"
					min={0}
					precision={2}
					bind:value={() => line.unit_sale_rupees, (v) => (lines[i].unit_sale_rupees = v ?? 0)}
				/>
			</div>
		</div>
	{/each}

	{#if lines.length > 0}
		<dl class="text-sm" aria-label="Quote totals">
			<div class="flex justify-between">
				<dt>Subtotal</dt>
				<dd class="tabular-nums">{formatMoney(totals.subtotal_paise)}</dd>
			</div>
			<div class="flex justify-between">
				<dt>GST</dt>
				<dd class="tabular-nums">{formatMoney(totals.tax_paise)}</dd>
			</div>
			<div class="flex justify-between font-semibold">
				<dt>Total</dt>
				<dd class="tabular-nums">{formatMoney(totals.grand_total_paise)}</dd>
			</div>
		</dl>
	{/if}
</div>
