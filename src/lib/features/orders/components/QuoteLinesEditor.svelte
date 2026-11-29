<script lang="ts">
	/**
	 * The lines of a quote: add a product (typeahead over the catalogue), set the quantity and the discount off the
	 * product's list rate, remove a line. Every price is Go's product master's (approvals, price integrity): the editor
	 * shows the list rate and previews the sale rate, and sends only the product, the quantity and the discount. The
	 * totals under it are a preview; Go's figures on the saved quote are the truth. When the caller's own discount
	 * limit is known (a revision carries it), a line above it says so: the quote then needs an approval to convert.
	 */
	import { Combobox, NumberInput } from '#lib/components/form/index.ts';
	import { Alert, Button } from '#lib/components/ui/index.ts';
	import { Icon, X } from '#lib/icons/index.ts';
	import { formatBps, formatMoney } from '#lib/utils/format.ts';
	import { percentToBps } from '#lib/utils/money.ts';
	import { createProductPicker } from '../product-picker.svelte';
	import type { ProductHit } from '../queries';
	import type { QuotationLineForm } from '../schemas';
	import { lineFormPreview, lineTotals, saleRatePaise } from '../view-models';

	type Props = {
		lines: QuotationLineForm[];
		error?: string | null;
		/** the caller's own discount limit in basis points, when known */
		limitBps?: number;
	};
	let { lines = $bindable(), error, limitBps }: Props = $props();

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
				gst_rate_bps: p.gst_rate_bps
			}
		];
		picker.setQuery('');
	}

	const overLimit = (l: QuotationLineForm) =>
		limitBps !== undefined && percentToBps(l.discount_pct) > limitBps;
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
					{#if line.list_rate_paise > 0 && line.discount_pct > 0}
						· sells at {formatMoney(
							saleRatePaise(line.list_rate_paise, percentToBps(line.discount_pct))
						)}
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
			<div class="col-span-2 grid grid-cols-2 gap-3">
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
					hint={limitBps !== undefined ? `Your limit is ${formatBps(limitBps)}` : undefined}
					error={overLimit(line) ? 'Above your limit: the order needs an approval' : undefined}
					bind:value={() => line.discount_pct, (v) => (lines[i].discount_pct = v ?? 0)}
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
