<script lang="ts">
	/**
	 * Make a quotation for a lead, or revise a draft one. A quote can only be made on a lead the caller may read: Go
	 * answers 404 `lead_not_found` for any other, which the form shows as "lead not found".
	 */
	import {
		FormSheet,
		LineItemsEditor,
		TextareaField,
		TypeaheadField,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { createProductPicker } from '#lib/features/inventory/index.ts';
	import { createLeadPicker } from '#lib/features/leads/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees } from '#lib/utils/money.ts';
	import { createQuotationMutation, reviseQuotationMutation } from '../queries';
	import { createQuotationSchema, type QuotationDto, type QuotationLineForm } from '../schemas';
	import { itemToLineForm, lineFormToItem, lineTotals, recordTitle } from '../view-models';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** the draft being revised; absent = a new quotation */
		quotation?: QuotationDto;
		onCreated?: (quotationId: string) => void;
	};
	let { open = $bindable(false), onOpenChange, quotation, onCreated }: Props = $props();

	const create = createQuotationMutation();
	const revise = reviseQuotationMutation();
	useResetOnChange(() => open, create, revise);
	const leadPicker = createLeadPicker();
	const productPicker = createProductPicker({ saleRate: true });

	// the price starts at the product's default sale rate; the totals under the lines are a preview, Go's figures on the
	// saved quote are the truth
	const LINE_COLUMNS: LineColumn<QuotationLineForm>[] = [
		{ key: 'quantity', label: 'Quantity', kind: 'integer', min: 1 },
		{ key: 'unit_sale_rupees', label: 'Price per unit', kind: 'money' }
	];

	/** The lines with the chosen product added, or `null` when it is already on the quote. */
	function withProduct(lines: QuotationLineForm[], productId: string): QuotationLineForm[] | null {
		const p = productPicker.hits.find((h) => h.id === productId);
		if (!p || lines.some((l) => l.product_id === p.id)) return null;
		productPicker.setQuery('');
		return [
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
	}

	async function onSubmit(v: {
		customer_lead_id: string;
		items: QuotationLineForm[];
		note?: string;
	}) {
		const req = { items: v.items.map(lineFormToItem), note: v.note || undefined };
		if (quotation) {
			await revise.mutateAsync({ id: quotation.id, req });
			return;
		}
		const made = await create.mutateAsync({ customer_lead_id: v.customer_lead_id, ...req });
		onCreated?.(made.quotation_id);
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title={quotation ? 'Revise quotation' : 'New quotation'}
	description={quotation
		? `A new revision of revision ${quotation.revision_number}. The customer keeps the earlier ones on record.`
		: 'Quote a lead you may read. Approving the quotation makes the order.'}
	submitLabel={quotation ? 'Save revision' : 'Create quotation'}
	schema={createQuotationSchema}
	initial={() => ({
		customer_lead_id: quotation?.customer_lead_id ?? '',
		items: quotation ? quotation.items.map(itemToLineForm) : [],
		note: ''
	})}
	{onSubmit}
	formId="quotation-form"
	validateOn="blur"
	errorLines={{ 404: 'That lead was not found.' }}
>
	{#snippet fields(form)}
		{#if quotation}
			<p class="text-sm">Customer: <strong>{recordTitle(quotation)}</strong></p>
		{:else}
			<TypeaheadField
				picker={leadPicker}
				label="Customer (a lead)"
				name="customer_lead_id"
				placeholder="Type a name"
				value={form.values.customer_lead_id}
				onPick={(v) => (form.values.customer_lead_id = v)}
				required
				error={form.errors.customer_lead_id}
			/>
		{/if}
		<LineItemsEditor
			bind:lines={form.values.items}
			columns={LINE_COLUMNS}
			label="Quotation lines"
			title={(l) => l.description ?? l.sku}
			sub={(l) => l.sku}
			error={form.errors.items as string | undefined}
			testId="quote-lines"
		>
			{#snippet adder()}
				<TypeaheadField
					picker={productPicker}
					label="Add a product"
					placeholder="Search by name or SKU"
					onPick={(id) => {
						const next = withProduct(form.values.items, id);
						if (next) form.values.items = next;
					}}
					failedText="The product search could not be completed. Try again."
				/>
			{/snippet}
			{#snippet summary()}
				{#if form.values.items.length > 0}
					{@const totals = lineTotals(form.values.items.map(lineFormToItem))}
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
		<TextareaField
			label="Note (optional)"
			name="note"
			maxlength={1000}
			bind:value={() => form.values.note ?? '', (v) => (form.values.note = v)}
			error={form.errors.note}
		/>
	{/snippet}
</FormSheet>
