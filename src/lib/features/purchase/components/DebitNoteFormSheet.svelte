<script lang="ts">
	/**
	 * Send goods back to a supplier (expired, damaged, short or at the wrong rate). The stock leaves the godown, batch by
	 * batch, and the supplier's payable falls by the same value in the one step. Returns are allowed within a year of the
	 * bill (CGST section 34 / 143): Go refuses a later one. Free stock cannot be returned.
	 */
	import {
		FormSheet,
		LineItemsEditor,
		Select,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { rupeesToPaise, paiseToRupees } from '#lib/utils/money.ts';
	import { billsOfSupplierQuery, issueDebitNoteMutation } from '../queries';
	import {
		debitNoteFormSchema,
		RETURN_REASONS,
		type DebitNoteLineForm,
		type PurchaseBillDto
	} from '../schemas';
	import { toDebitNoteBody } from '../view-models';
	import BatchAdder from './BatchAdder.svelte';
	import SupplierSelect from './SupplierSelect.svelte';

	type Props = {
		open: boolean;
		onOpenChange: (open: boolean) => void;
		/** return against this bill (the bill's own "Return goods") */
		bill?: PurchaseBillDto;
		onCreated?: (id: string) => void;
	};
	let { open = $bindable(false), onOpenChange, bill, onCreated }: Props = $props();

	const issue = issueDebitNoteMutation();
	useResetOnChange(() => open, issue);

	let supplier = $state('');
	$effect(() => {
		if (open) supplier = bill?.supplier_id ?? '';
	});
	const bills = billsOfSupplierQuery(() => supplier);

	const COLUMNS: LineColumn<DebitNoteLineForm>[] = [
		{ key: 'qty', label: 'Quantity returned', kind: 'integer', min: 1 },
		{ key: 'rate_rupees', label: 'Rate per unit', kind: 'money' }
	];
	const total = (lines: DebitNoteLineForm[]) =>
		lines.reduce((s, l) => s + l.qty * rupeesToPaise(l.rate_rupees), 0);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Return goods to supplier"
	description="Issues a debit note. The stock leaves the godown and the supplier's payable falls in one step."
	submitLabel="Return goods"
	schema={debitNoteFormSchema}
	initial={() => ({
		supplier_id: bill?.supplier_id ?? '',
		bill_id: bill?.id ?? '',
		reason: 'expired' as const,
		lines: []
	})}
	onSubmit={async (v) => {
		const made = await issue.mutateAsync(toDebitNoteBody(v));
		if (made) onCreated?.(made.id);
	}}
	formId="debit-note-form"
	validateOn="blur"
	errorLines={{
		409: 'This return cannot be made: more than the batch holds, free stock, or past the one-year return window.',
		404: 'That supplier, bill or batch was not found.'
	}}
>
	{#snippet fields(form)}
		<SupplierSelect
			value={form.values.supplier_id}
			onChange={(id) => {
				supplier = id;
				form.values.supplier_id = id;
				form.values.bill_id = '';
			}}
			disabled={Boolean(bill)}
			error={form.errors.supplier_id}
		/>
		{#if form.values.supplier_id}
			<Select
				label="Against bill"
				hint="Optional: the bill the goods came on"
				placeholder="No bill"
				options={(bills.data ?? []).map((b) => ({
					value: b.id,
					label: `${b.number} · invoice ${b.invoice_no}`
				}))}
				bind:value={form.values.bill_id}
			/>
		{/if}
		<Select
			label="Reason"
			name="reason"
			options={RETURN_REASONS}
			required
			bind:value={
				() => form.values.reason, (v) => (form.values.reason = v as typeof form.values.reason)
			}
			error={form.errors.reason}
		/>
		<LineItemsEditor
			bind:lines={form.values.lines}
			columns={COLUMNS}
			label="Goods returned"
			title={(l) => l.label}
			error={form.errors.lines as string | undefined}
			testId="return-lines"
		>
			{#snippet adder()}
				<BatchAdder
					onPick={(b) => {
						if (form.values.lines.some((l) => l.batch_id === b.batchId)) return;
						form.values.lines = [
							...form.values.lines,
							{
								product_id: b.productId,
								label: `${b.productName} · batch ${b.batchNumber}`,
								batch_id: b.batchId,
								qty: 1,
								rate_rupees: paiseToRupees(b.costPaise)
							}
						];
					}}
				/>
			{/snippet}
			{#snippet summary()}
				{#if form.values.lines.length > 0}
					<p class="flex justify-between text-sm font-semibold">
						<span>Value before GST</span>
						<span class="tabular-nums">{formatMoney(total(form.values.lines))}</span>
					</p>
				{/if}
			{/snippet}
		</LineItemsEditor>
	{/snippet}
</FormSheet>
