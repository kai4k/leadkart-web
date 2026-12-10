<script lang="ts">
	/**
	 * The lines of a quote, on the shared `LineItemsEditor`: add a product (typeahead over the catalogue), set the
	 * quantity and the discount off the product's list rate, remove a line. Every price is Go's product master's
	 * (approvals, price integrity): the editor shows the list rate and previews the sale rate, and sends only the
	 * product, the quantity and the discount. The totals under it are a preview; Go's figures on the saved quote are the
	 * truth. When the caller's own discount limit is known, a line above it says so: the quote then needs an approval to
	 * convert. A caller who may type a rate (`orders.quotations.override_rate`) gets a Rate field in place of the
	 * discount; the discount it leaves off the list rate counts against their limit the same way (Go refuses it where
	 * the company prices from the master only).
	 */
	import type { LineColumn } from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import TypeaheadField from '#lib/components/form/TypeaheadField.svelte';
	import { createProductPicker } from '#lib/features/inventory/index.ts';
	import { formatBps, formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees } from '#lib/utils/money.ts';
	import type { QuotationLineForm } from '../schemas';
	import { lineDiscountBps, lineFormPreview, lineTotals } from '../view-models';

	type Props = {
		lines: QuotationLineForm[];
		/** the form's errors: the list's under `items`, a line's under `items.<i>` (`line-errors.ts`) */
		errors?: Readonly<Record<string, string | undefined>>;
		/** the caller's own discount limit in basis points, when known */
		limitBps?: number;
		/** the caller may type a line's rate instead of a discount */
		mayTypeRate?: boolean;
	};
	let { lines = $bindable(), errors, limitBps, mayTypeRate = false }: Props = $props();

	const picker = createProductPicker({ saleRate: true });
	const totals = $derived(lineTotals(lines.map(lineFormPreview)));

	function add(productId: string) {
		const p = picker.hits.find((h) => h.id === productId);
		// a medicine without a GST rate cannot be quoted: its option says so (Go refuses it with `missing_field`)
		if (!p || p.gst_rate_bps === null || lines.some((l) => l.product_id === p.id)) return;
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

	const OVER_LIMIT = 'Above your limit: the order needs an approval';
	const overLimit = (l: QuotationLineForm) =>
		limitBps !== undefined && lineDiscountBps(l) > limitBps;
	const typedRate = (l: QuotationLineForm) => l.rate_rupees > 0;

	const columns: LineColumn<QuotationLineForm>[] = $derived([
		{ key: 'quantity', label: 'Quantity', kind: 'integer', min: 1 },
		{
			key: 'discount_pct',
			label: 'Discount',
			kind: 'percent',
			max: 99.99,
			readonly: typedRate,
			hint: limitBps !== undefined ? `Your limit is ${formatBps(limitBps)}` : undefined,
			error: (l) => (overLimit(l) && !typedRate(l) ? OVER_LIMIT : undefined)
		},
		...(mayTypeRate
			? [
					{
						key: 'rate_rupees',
						label: 'Rate',
						kind: 'money',
						zeroIsBlank: true,
						max: (l: QuotationLineForm) =>
							l.list_rate_paise > 0 ? paiseToRupees(l.list_rate_paise) : undefined,
						hint: 'Instead of a discount',
						error: (l: QuotationLineForm) =>
							overLimit(l) && typedRate(l) ? OVER_LIMIT : undefined,
						// a typed rate takes the place of the discount
						onChange: (l: QuotationLineForm) => {
							if (typedRate(l)) l.discount_pct = 0;
						}
					} satisfies LineColumn<QuotationLineForm>
				]
			: [])
	]);

	/** The SKU and the list rate, and what the line sells at once it has a discount. */
	function sub(line: QuotationLineForm): string {
		const list = line.list_rate_paise > 0 ? formatMoney(line.list_rate_paise) : 'priced when saved';
		const bps = lineDiscountBps(line);
		const sells =
			line.list_rate_paise > 0 && bps > 0
				? ` · sells at ${formatMoney(lineFormPreview(line).unit_sale_paise)} (${formatBps(bps)} off)`
				: '';
		return `${line.sku} · list ${list}${sells}`;
	}
</script>

<LineItemsEditor
	bind:lines
	{columns}
	label="Quotation lines"
	name="items"
	title={(l) => l.description ?? l.sku}
	{sub}
	{errors}
	fieldsPerRow={mayTypeRate ? 3 : 2}
	testId="quote-lines"
>
	{#snippet adder()}
		<TypeaheadField
			{picker}
			label="Add a product"
			placeholder="Search by name or SKU"
			onPick={add}
			failedText="The product search could not be completed. Try again."
		/>
	{/snippet}
	{#snippet summary()}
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
	{/snippet}
</LineItemsEditor>
