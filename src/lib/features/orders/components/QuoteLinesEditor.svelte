<script lang="ts">
	/**
	 * The lines of a quote: add a product (typeahead over the catalogue), set the quantity and the discount off the
	 * product's list rate, remove a line. Every price is Go's product master's (approvals, price integrity): the editor
	 * shows the list rate and previews the sale rate, and sends only the product, the quantity and the discount. The
	 * totals under it are a preview; Go's figures on the saved quote are the truth. When the caller's own discount
	 * limit is known (a revision carries it), a line above it says so: the quote then needs an approval to convert.
	 * A caller who may type a rate (`orders.quotations.override_rate`) gets a Rate field in place of the discount; the
	 * discount it leaves off the list rate counts against their limit the same way (Go refuses it where the company
	 * prices from the master only).
	 */
	import { Combobox, NumberInput } from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { Icon, X } from '#lib/icons/index.ts';
	import { formatBps, formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees } from '#lib/utils/money.ts';
	import { createProductPicker } from '../product-picker.svelte';
	import type { ProductHit } from '../queries';
	import type { QuotationLineForm } from '../schemas';
	import { lineDiscountBps, lineFormPreview, lineTotals } from '../view-models';

	type Props = {
		lines: QuotationLineForm[];
		error?: string | null;
		/** the caller's own discount limit in basis points, when known */
		limitBps?: number;
		/** the caller may type a line's rate instead of a discount */
		mayTypeRate?: boolean;
	};
	let { lines = $bindable(), error, limitBps, mayTypeRate = false }: Props = $props();

	const picker = createProductPicker();
	const totals = $derived(lineTotals(lines.map(lineFormPreview)));

	function add(productId: string) {
		const p: ProductHit | undefined = picker.hits.find((h) => h.id === productId);
		if (!p || lines.some((l) => l.product_id === p.id)) return;
		lines = [
			...lines,
			{
				product_id: p.id,
				sku: p.sku,
				description: p.name,
				quantity: 1,
				discount_pct: 0,
				list_rate_paise: p.default_sale_rate_paise,
				gst_rate_bps: p.gst_rate_bps,
				rate_rupees: 0
			}
		];
		picker.setQuery('');
	}

	const overLimit = (l: QuotationLineForm) =>
		limitBps !== undefined && lineDiscountBps(l) > limitBps;
	const overLimitError = 'Above your limit: the order needs an approval';
</script>

<div class="stack" data-testid="quote-lines">
	<Combobox
		label="Add a product"
		placeholder="Search by name or SKU"
		options={picker.options}
		value=""
		onValueChange={add}
		onInput={picker.setQuery}
		loading={picker.loading}
		emptyState={picker.emptyState}
		{error}
	/>
	{#if picker.failed}
		<Alert variant="destructive">The product search could not be completed. Try again.</Alert>
	{/if}

	{#each lines as line, i (line.product_id)}
		<div
			class="material-tray rounded-control grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 p-3"
		>
			<div class="min-w-0">
				<p class="truncate text-sm font-medium">{line.description ?? line.sku}</p>
				<p class="text-muted-foreground text-meta">
					{line.sku} · list {line.list_rate_paise > 0
						? formatMoney(line.list_rate_paise)
						: 'priced when saved'}
					{#if line.list_rate_paise > 0 && lineDiscountBps(line) > 0}
						· sells at {formatMoney(lineFormPreview(line).unit_sale_paise)}
						({formatBps(lineDiscountBps(line))} off)
					{/if}
				</p>
			</div>
			<Button
				variant="ghost"
				size="sm"
				aria-label="Remove {line.description ?? line.sku}"
				onclick={() => (lines = lines.filter((_, j) => j !== i))}
			>
				<Icon icon={X} size="xs" />
			</Button>
			<div class={['col-span-2 grid gap-3', mayTypeRate ? 'grid-cols-3' : 'grid-cols-2']}>
				<NumberInput
					label="Quantity"
					min={1}
					precision={0}
					bind:value={() => line.quantity, (v) => (lines[i].quantity = v ?? 1)}
				/>
				<NumberInput
					label="Discount"
					suffix="%"
					min={0}
					max={99.99}
					precision={2}
					disabled={line.rate_rupees > 0}
					hint={limitBps !== undefined ? `Your limit is ${formatBps(limitBps)}` : undefined}
					error={overLimit(line) && line.rate_rupees === 0 ? overLimitError : undefined}
					bind:value={() => line.discount_pct, (v) => (lines[i].discount_pct = v ?? 0)}
				/>
				{#if mayTypeRate}
					<NumberInput
						label="Rate"
						prefix="₹"
						min={0}
						max={line.list_rate_paise > 0 ? paiseToRupees(line.list_rate_paise) : undefined}
						precision={2}
						hint="Instead of a discount"
						error={overLimit(line) && line.rate_rupees > 0 ? overLimitError : undefined}
						bind:value={
							() => line.rate_rupees || null,
							(v) => {
								lines[i].rate_rupees = v ?? 0;
								if (v) lines[i].discount_pct = 0;
							}
						}
					/>
				{/if}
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
