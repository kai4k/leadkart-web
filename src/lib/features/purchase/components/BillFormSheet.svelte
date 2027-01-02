<script lang="ts">
	/**
	 * Enter a supplier's bill against the goods received. A bill takes at most what was received and not yet billed
	 * (the three-way match: order, receipt, bill). Go works the GST by head (CGST + SGST within the state, IGST between
	 * states), the due date from the supplier's terms (capped at 45 days for a micro or small supplier) and holds a bill
	 * whose rate is above the order's until someone accepts the difference. The same supplier invoice cannot be entered
	 * twice in a financial year. A held bill is entered again in the same sheet: its supplier, receipt lines and
	 * quantities stay.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { onField, onFieldNames } from '#lib/api/on-field.ts';
	import {
		DatePicker,
		FormSheet,
		NumberInput,
		Select,
		TextField
	} from '#lib/components/form/index.ts';
	import Switch from '#lib/components/form/Switch.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import { toast } from '#lib/components/ui/index.ts';
	import { session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import * as api from '../api';
	import {
		postBillMutation,
		purchaseKeys,
		reviseBillMutation,
		unbilledReceiptsQuery
	} from '../queries';
	import {
		billFormSchema,
		type BillLineForm,
		type GoodsReceipt,
		type PurchaseBillDto
	} from '../schemas';
	import { billFormFromBill, billLinesFromReceipt, todayIso, toBillBody } from '../view-models';
	import BillAmounts from './BillAmounts.svelte';
	import SupplierSelect from './SupplierSelect.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** bill this receipt (the receipt's own "Enter the bill") */
		receipt?: GoodsReceipt;
		/** the held bill to enter again */
		bill?: PurchaseBillDto;
		onCreated?: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, receipt, bill, onCreated }: Props = $props();

	const post = postBillMutation();
	useResetOnChange(() => open, post);
	const submit = createCommandSubmit(post, () => open);
	const revise = reviseBillMutation();
	useResetOnChange(() => open, revise);
	const submitRevision = createCommandSubmit(revise, () => open);
	// the version the fields were filled from: a re-read behind the open sheet must not pass another's edit
	let readVersion = 0;
	const client = useQueryClient();

	let supplier = $state('');
	$effect(() => {
		if (!open) return;
		supplier = bill?.supplier_id ?? receipt?.supplier_id ?? '';
	});
	const receipts = unbilledReceiptsQuery(() => supplier);

	async function linesOf(receiptId: string): Promise<BillLineForm[]> {
		const g = await client.fetchQuery({
			queryKey: purchaseKeys.detail('receipt', receiptId),
			queryFn: ({ signal }) => api.getReceipt(receiptId, signal)
		});
		return billLinesFromReceipt(g);
	}
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title={bill ? `Edit bill ${bill.number}` : 'Enter supplier bill'}
	description={bill
		? 'Correct what was entered. The goods and quantities stay; anyone who edits the bill cannot accept its difference.'
		: 'Choose the goods received that this bill is for. GST is worked out by head as you type.'}
	submitLabel="Save bill"
	schema={billFormSchema}
	initial={() => {
		if (bill) {
			readVersion = bill.version;
			return billFormFromBill(bill);
		}
		return {
			supplier_id: receipt?.supplier_id ?? '',
			invoice_no: '',
			bill_date: todayIso(),
			itc_eligible: true,
			invoice_total_rupees: 0,
			lines: receipt ? billLinesFromReceipt(receipt) : [],
			charges: [],
			tcs_rupees: 0
		};
	}}
	onSubmit={async (v) => {
		try {
			if (bill) {
				await submitRevision({ id: bill.id, body: { ...toBillBody(v), version: readVersion } });
			} else {
				const made = await submit({ body: toBillBody(v) });
				if (made) onCreated?.(made.id);
			}
		} catch (e) {
			// the lines and their GST are too far from the printed total: said on that field, beside Go's live figures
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
			error={bill ? revise.error : post.error}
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
			disabled={Boolean(receipt || bill)}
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
			hint="As printed on the supplier's invoice, GST included."
			bind:value={
				() => form.values.invoice_total_rupees || null,
				(v) => (form.values.invoice_total_rupees = v ?? 0)
			}
			error={form.errors.invoice_total_rupees}
		/>
		<Switch label="Claim the GST as input tax credit" bind:checked={form.values.itc_eligible} />
		{#if form.values.supplier_id && !receipt && !bill}
			<QueryState query={receipts} noun="goods waiting to be billed">
				{#snippet children(waiting)}
					<Select
						label="Add goods received"
						placeholder={waiting.length
							? 'Choose a receipt to bill'
							: 'Nothing is waiting to be billed'}
						options={waiting.map((r) => ({
							value: r.id,
							label: `${r.number} · their ref ${r.supplier_ref}`
						}))}
						bind:value={
							() => '',
							(id) => {
								if (!id || form.values.lines.some((l) => l.grn_id === id)) return;
								// checked again when the receipt arrives: picking it twice quickly must not bill it twice
								void linesOf(id).then(
									(lines) => {
										if (form.values.lines.some((l) => l.grn_id === id)) return;
										form.values.lines = [...form.values.lines, ...lines];
									},
									(e: unknown) => toast.error(describeError(e))
								);
							}
						}
					/>
				{/snippet}
			</QueryState>
		{/if}
		<BillAmounts bind:values={form.values} errors={form.errors} held={Boolean(bill)} />
	{/snippet}
</FormSheet>
