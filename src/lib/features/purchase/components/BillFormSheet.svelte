<script lang="ts">
	/**
	 * Enter a supplier's bill against the goods received. A bill takes at most what was received and not yet billed
	 * (the three-way match: order, receipt, bill). Go works the GST by head (CGST + SGST within the state, IGST between
	 * states), the due date from the supplier's terms (capped at 45 days for a micro or small supplier) and holds a bill
	 * whose rate is above the order's until someone accepts the difference. The same supplier invoice cannot be entered
	 * twice in a financial year.
	 */
	import { useQueryClient } from '@tanstack/svelte-query';
	import { ApiError } from '#lib/api/errors.ts';
	import { onField, onFieldNames } from '#lib/api/on-field.ts';
	import { Button, DescriptionList, type DescriptionItem } from '#lib/components/ui/index.ts';
	import {
		DatePicker,
		FormSheet,
		NumberInput,
		Select,
		TextField,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import Switch from '#lib/components/form/Switch.svelte';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import { session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { GST_SLAB_OPTIONS } from '#lib/utils/gst-slabs.ts';
	import * as api from '../api';
	import { postBillMutation, purchaseKeys, unbilledReceiptsQuery } from '../queries';
	import {
		billFormSchema,
		type BillChargeForm,
		type BillLineForm,
		type GoodsReceipt
	} from '../schemas';
	import {
		BILL_CHARGE_LABEL,
		billLinesFromReceipt,
		mismatchRows,
		newBillCharge,
		todayIso,
		toBillBody
	} from '../view-models';
	import SupplierSelect from './SupplierSelect.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** bill this receipt (the receipt's own "Enter the bill") */
		receipt?: GoodsReceipt;
		onCreated?: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, receipt, onCreated }: Props = $props();

	const post = postBillMutation();
	useResetOnChange(() => open, post);
	const client = useQueryClient();

	let supplier = $state('');
	/** what Go said when the lines and their GST were too far from the printed total: what they come to, and the allowance */
	let mismatch = $state<Record<string, string> | undefined>();
	/** and the parts of that total */
	let parts = $state<DescriptionItem[]>([]);
	$effect(() => {
		if (!open) return;
		supplier = receipt?.supplier_id ?? '';
		mismatch = undefined;
		parts = [];
	});
	const receipts = unbilledReceiptsQuery(() => supplier);

	async function linesOf(receiptId: string): Promise<BillLineForm[]> {
		const g = await client.fetchQuery({
			queryKey: purchaseKeys.detail('receipt', receiptId),
			queryFn: ({ signal }) => api.getReceipt(receiptId, signal)
		});
		return billLinesFromReceipt(g);
	}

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

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Enter supplier bill"
	description="Choose the goods received that this bill is for. GST is worked out by head when it is saved."
	submitLabel="Save bill"
	schema={billFormSchema}
	initial={() => ({
		supplier_id: receipt?.supplier_id ?? '',
		invoice_no: '',
		bill_date: todayIso(),
		itc_eligible: true,
		invoice_total_rupees: 0,
		lines: receipt ? billLinesFromReceipt(receipt) : [],
		charges: [],
		tcs_rupees: 0
	})}
	onSubmit={async (v) => {
		// what the last refusal said was about the last figures sent
		mismatch = undefined;
		parts = [];
		try {
			const made = await post.mutateAsync(toBillBody(v));
			if (made) onCreated?.(made.id);
		} catch (e) {
			// the lines and their GST are more than a rupee away from the printed total: said on that field
			if (e instanceof ApiError && e.code === 'invoice_total_mismatch') {
				mismatch = e.copyValues;
				parts = mismatchRows(e.computed);
			}
			const named = onField(e, {
				invoice_total_mismatch: 'invoice_total_rupees',
				date_in_future: 'bill_date'
			});
			throw onFieldNames(named, { tcs_paise: 'tcs_rupees' });
		}
	}}
	says={saidByNote}
	formId="purchase-bill-form"
	validateOn="blur"
	errorLines={{
		409: 'This bill cannot be saved: the invoice may already be entered, or more is billed than was received.',
		404: 'That supplier or receipt was not found.'
	}}
>
	{#snippet fields(form)}
		<!-- a refusal for a field a record misses (the company's GSTIN, a medicine's GST rate) names it and its record -->
		<MissingFieldNote
			error={post.error}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
		/>
		<SupplierSelect
			value={form.values.supplier_id}
			onChange={(id) => {
				supplier = id;
				form.values.supplier_id = id;
				form.values.lines = [];
			}}
			disabled={Boolean(receipt)}
			error={form.errors.supplier_id}
		/>
		<div class="grid grid-cols-2 gap-3">
			<TextField
				label="Supplier's invoice number"
				name="invoice_no"
				maxlength={100}
				required
				bind:value={form.values.invoice_no}
				error={form.errors.invoice_no}
			/>
			<DatePicker
				label="Bill date"
				required
				bind:valueString={form.values.bill_date}
				error={form.errors.bill_date}
			/>
		</div>
		<NumberInput
			label="Invoice total"
			name="invoice_total_rupees"
			prefix="₹"
			min={0}
			precision={2}
			required
			hint={mismatch?.computed && mismatch.tolerance
				? `The lines and GST come to ${mismatch.computed}. The total printed on the invoice must be within ${mismatch.tolerance} of that.`
				: "As printed on the supplier's invoice, GST included."}
			bind:value={
				() => form.values.invoice_total_rupees || null,
				(v) => (form.values.invoice_total_rupees = v ?? 0)
			}
			error={form.errors.invoice_total_rupees}
		/>
		{#if parts.length}
			<div data-testid="bill-computed">
				<DescriptionList items={parts} />
			</div>
		{/if}
		<Switch label="Claim the GST as input tax credit" bind:checked={form.values.itc_eligible} />
		{#if form.values.supplier_id && !receipt}
			<Select
				label="Add goods received"
				placeholder={(receipts.data ?? []).length
					? 'Choose a receipt to bill'
					: 'Nothing is waiting to be billed'}
				options={(receipts.data ?? []).map((r) => ({
					value: r.id,
					label: `${r.number} · their ref ${r.supplier_ref}`
				}))}
				bind:value={
					() => '',
					(id) => {
						if (!id || form.values.lines.some((l) => l.grn_id === id)) return;
						// checked again when the receipt arrives: picking it twice quickly must not bill it twice
						void linesOf(id).then((lines) => {
							if (form.values.lines.some((l) => l.grn_id === id)) return;
							form.values.lines = [...form.values.lines, ...lines];
						});
					}
				}
			/>
		{/if}
		<LineItemsEditor
			bind:lines={form.values.lines}
			columns={COLUMNS}
			label="Bill lines"
			title={(l) => l.label}
			name="lines"
			errors={form.errors}
			fieldsPerRow={3}
			testId="bill-lines"
		/>
		<LineItemsEditor
			bind:lines={form.values.charges}
			columns={CHARGE_COLUMNS}
			label="Freight and other charges"
			title={(c) => BILL_CHARGE_LABEL[c.kind]}
			name="charges"
			errors={form.errors}
			testId="bill-charges"
		>
			{#snippet adder()}
				<Button
					variant="secondary"
					size="sm"
					disabled={form.values.charges.length >= 10}
					onclick={() => (form.values.charges = [...form.values.charges, newBillCharge()])}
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
			bind:value={() => form.values.tcs_rupees || null, (v) => (form.values.tcs_rupees = v ?? 0)}
			error={form.errors.tcs_rupees}
		/>
	{/snippet}
</FormSheet>
