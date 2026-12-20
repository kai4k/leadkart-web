<script lang="ts">
	/**
	 * The figures of a bill being entered: its lines, charges and TCS, and what Go works them out to while they are typed.
	 * No money is worked out here: every amount shown is Go's answer.
	 */
	import type { z } from 'zod';
	import { Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { NumberInput, type LineColumn } from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import { formatMoney } from '#lib/utils/format.ts';
	import { GST_SLAB_OPTIONS } from '#lib/utils/gst-slabs.ts';
	import { createBillPreview } from '../bill-preview.svelte';
	import type { billFormSchema, BillChargeForm, BillLineForm } from '../schemas';
	import {
		BILL_CHARGE_LABEL,
		billAmountRows,
		newBillCharge,
		previewLineText,
		toBillPreviewBody
	} from '../view-models';

	type Props = {
		/** the form's own values: the fields here write into them */
		values: z.output<typeof billFormSchema>;
		errors: Readonly<Record<string, string | undefined>>;
	};
	let { values = $bindable(), errors }: Props = $props();

	const preview = createBillPreview(() => toBillPreviewBody(values));
	const amounts = $derived(preview.amounts);
	/** the printed total is further from Go's figure than it allows: said before the save refuses it */
	const apart = $derived(!preview.stale && amounts?.invoice_total_within_tolerance === false);

	const COLUMNS: LineColumn<BillLineForm>[] = [
		{ key: 'qty', label: 'Quantity billed', kind: 'integer', min: 1 },
		{ key: 'rate_rupees', label: "Supplier's rate", kind: 'money' },
		// taken off in this order: trade, then scheme, then cash
		{
			key: 'trade_discount_pct',
			label: 'Trade discount',
			kind: 'percent',
			max: 100,
			zeroIsBlank: true
		},
		{ key: 'scheme_discount_rupees', label: 'Scheme discount', kind: 'money', zeroIsBlank: true },
		{
			key: 'cash_discount_pct',
			label: 'Cash discount',
			kind: 'percent',
			max: 100,
			zeroIsBlank: true
		}
	];
	const CHARGE_COLUMNS: LineColumn<BillChargeForm>[] = [
		{
			key: 'kind',
			label: 'Kind',
			kind: 'select',
			options: Object.entries(BILL_CHARGE_LABEL).map(([value, label]) => ({ value, label }))
		},
		{
			key: 'gst_rate_slab',
			label: 'GST',
			kind: 'select',
			optional: true,
			options: [{ value: '', label: 'No GST' }, ...GST_SLAB_OPTIONS]
		},
		{ key: 'amount_rupees', label: 'Amount', kind: 'money', zeroIsBlank: true },
		{ key: 'label', label: 'Label', kind: 'text', optional: true, hint: 'Needed for Other' }
	];
</script>

<LineItemsEditor
	bind:lines={values.lines}
	columns={COLUMNS}
	label="Bill lines"
	title={(l) => l.label}
	sub={(l) => previewLineText(amounts?.lines ?? [], l)}
	name="lines"
	{errors}
	fieldsPerRow={3}
	testId="bill-lines"
/>
<LineItemsEditor
	bind:lines={values.charges}
	columns={CHARGE_COLUMNS}
	label="Freight and other charges"
	title={(c) => BILL_CHARGE_LABEL[c.kind]}
	name="charges"
	{errors}
	testId="bill-charges"
>
	{#snippet adder()}
		<Button
			variant="secondary"
			size="sm"
			disabled={values.charges.length >= 10}
			onclick={() => (values.charges = [...values.charges, newBillCharge()])}
		>
			Add charge
		</Button>
	{/snippet}
</LineItemsEditor>
<NumberInput
	label="TCS"
	name="tcs_rupees"
	prefix="₹"
	min={0}
	precision={2}
	hint="Tax collected at source, as printed on the invoice"
	bind:value={() => values.tcs_rupees || null, (v) => (values.tcs_rupees = v ?? 0)}
	error={errors.tcs_rupees}
/>
{#if amounts || preview.refused}
	<div class="stack" data-testid="bill-preview">
		<p class="text-muted-foreground text-sm" role="status">
			{#if !amounts}
				These figures cannot be totalled yet.
			{:else if preview.refused}
				Out of date: what is entered now cannot be totalled. These are the last totals worked out.
			{:else if preview.stale}
				Out of date: the totals are being worked out again.
			{:else if apart}
				The lines and GST come to {formatMoney(amounts.computed_total_paise)}. The total printed on
				the invoice must be within {formatMoney(amounts.invoice_total_tolerance_paise)} of that.
			{/if}
		</p>
		{#if amounts}
			<DescriptionList items={billAmountRows(amounts)} />
		{/if}
	</div>
{/if}
