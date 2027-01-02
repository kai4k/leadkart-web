<script lang="ts">
	/**
	 * Book goods in. Against a purchase order the lines start from what the order still waits for; without one (for a
	 * member who may book goods in directly) the lines are added by hand. Each line carries the batch, its manufacturing
	 * and expiry dates and the MRP, because that is what puts the stock into the godown, batch by batch, once the receipt is confirmed.
	 * A line may also carry free stock and rejected stock: rejected units are counted but never enter the godown.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { onField } from '#lib/api/on-field.ts';
	import {
		DatePicker,
		FormSheet,
		Select,
		TextareaField,
		TextField,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import * as api from '../api';
	import { awaitingOrdersQuery, postReceiptMutation, purchaseKeys } from '../queries';
	import {
		lineNeedsBatch,
		receiptFormSchema,
		type PurchaseOrderDto,
		type ReceiptLineForm
	} from '../schemas';
	import { receiptLinesFromOrder, todayIso, toReceiptBody } from '../view-models';
	import ItemAdder from './ItemAdder.svelte';
	import SupplierSelect from './SupplierSelect.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** book against this order (the order's own "Receive goods") */
		order?: PurchaseOrderDto;
		onCreated?: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, order, onCreated }: Props = $props();

	const post = postReceiptMutation();
	useResetOnChange(() => open, post);
	const submit = createCommandSubmit(post, () => open);
	const client = useQueryClient();
	const mayDirect = $derived(session.canAny(P.purchaseReceiptsDirect));

	// the supplier chosen in the form, mirrored here because the orders it may be booked against are a query
	let supplier = $state('');
	$effect(() => {
		if (open) supplier = order?.supplier_id ?? '';
	});
	const orders = awaitingOrdersQuery(
		() => supplier,
		() => !order
	);

	let picked = 0;

	/** The lines an order still waits for (the order is read once and kept). */
	async function linesOf(orderId: string): Promise<ReceiptLineForm[]> {
		const po = await client.fetchQuery({
			queryKey: purchaseKeys.detail('order', orderId),
			queryFn: ({ signal }) => api.getOrder(orderId, signal)
		});
		return receiptLinesFromOrder(po);
	}

	// Go needs a medicine's batch, both dates and MRP, so they are asked for (a packing material has none of them)
	const COLUMNS: LineColumn<ReceiptLineForm>[] = [
		{ key: 'batch_number', label: 'Batch number', kind: 'text', when: lineNeedsBatch },
		{ key: 'mfg_date', label: 'Manufactured', kind: 'date', when: lineNeedsBatch },
		{
			key: 'expiry_month',
			label: 'Expiry (as printed)',
			kind: 'text',
			hint: 'Month and year, like 03/2028',
			when: lineNeedsBatch
		},
		{ key: 'mrp_rupees', label: 'MRP', kind: 'money', when: lineNeedsBatch },
		// a medicine from a trader: who made it and their licence (Go needs both for a new batch)
		{
			key: 'manufacturer_name',
			label: 'Maker',
			kind: 'text',
			hint: 'Blank takes the medicine’s own maker',
			optional: true,
			when: lineNeedsBatch
		},
		{
			key: 'manufacturing_licence_number',
			label: 'Maker’s licence',
			kind: 'text',
			hint: 'Needed for a new batch from a trader or distributor',
			optional: true,
			when: lineNeedsBatch
		},
		{ key: 'rate_rupees', label: 'Rate per unit', kind: 'money', zeroIsBlank: true },
		{ key: 'received_qty', label: 'Received', kind: 'integer' },
		{ key: 'free_qty', label: 'Free', kind: 'integer', optional: true },
		{ key: 'rejected_qty', label: 'Rejected', kind: 'integer', optional: true }
	];
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Book goods in"
	description="Stock enters the godown, batch by batch, once the receipt is confirmed."
	submitLabel="Book goods in"
	schema={receiptFormSchema}
	initial={() => ({
		supplier_id: order?.supplier_id ?? '',
		purchase_order_id: order?.id ?? '',
		supplier_ref: '',
		received_on: todayIso(),
		notes: '',
		lines: order ? receiptLinesFromOrder(order) : []
	})}
	onSubmit={async (v) => {
		try {
			const made = await submit({ body: toReceiptBody(v) });
			if (made) onCreated?.(made.id);
		} catch (e) {
			// a bad batch spec and a date after today are said on what caused them; a delivery already booked
			// (`duplicate_receipt`, which names its GRN) and a batch made at the same moment stay in the banner
			throw onField(e, { invalid_batch: 'lines', date_in_future: 'received_on' });
		}
	}}
	says={saidByNote}
	formId="goods-receipt-form"
	validateOn="blur"
	errorLines={{
		409: 'This cannot be booked: check the quantities against the order and the batch.',
		404: 'That supplier, order or item was not found.'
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
				form.values.purchase_order_id = '';
				form.values.lines = [];
			}}
			disabled={Boolean(order)}
			error={form.errors.supplier_id}
		/>
		{#if !order && form.values.supplier_id}
			<Select
				label="Against purchase order"
				hint={mayDirect ? 'Leave empty to book goods in without an order' : undefined}
				placeholder={mayDirect ? 'No order (direct)' : 'Choose an order'}
				options={(orders.data ?? []).map((o) => ({
					value: o.id,
					label: `${o.number} · ${o.expected_on ?? 'no date'}`
				}))}
				bind:value={
					() => form.values.purchase_order_id,
					(id) => {
						form.values.purchase_order_id = id;
						form.values.lines = [];
						// the answer of the order picked last wins, however late an earlier one arrives
						const mine = ++picked;
						if (id)
							void linesOf(id).then((lines) => {
								if (mine === picked) form.values.lines = lines;
							});
					}
				}
			/>
		{/if}
		<div class="grid grid-cols-2 gap-3">
			<TextField
				label="Supplier's challan or invoice no."
				name="supplier_ref"
				maxlength={100}
				required
				bind:value={form.values.supplier_ref}
				error={form.errors.supplier_ref}
			/>
			<DatePicker
				label="Received on"
				required
				bind:valueString={form.values.received_on}
				error={form.errors.received_on}
			/>
		</div>
		<LineItemsEditor
			bind:lines={form.values.lines}
			columns={COLUMNS}
			label="Goods received"
			title={(l) => l.label}
			sub={(l) => (l.po_line_no > 0 ? `Order line ${l.po_line_no}` : 'Not on an order')}
			name="lines"
			errors={form.errors}
			testId="receipt-lines"
		>
			{#snippet adder()}
				{#if !form.values.purchase_order_id}
					<ItemAdder
						onPick={(item) => {
							form.values.lines = [
								...form.values.lines,
								{
									kind: item.kind,
									item_id: item.id,
									label: item.label,
									po_line_no: 0,
									batch_number: '',
									mfg_date: undefined,
									expiry_month: '',
									mrp_rupees: undefined,
									rate_rupees: 0,
									received_qty: 1,
									free_qty: 0,
									rejected_qty: 0
								}
							];
						}}
					/>
				{/if}
			{/snippet}
		</LineItemsEditor>
		<TextareaField
			label="Notes"
			name="notes"
			maxlength={1000}
			bind:value={form.values.notes}
			error={form.errors.notes}
		/>
	{/snippet}
</FormSheet>
