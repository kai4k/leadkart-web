<script lang="ts">
	/**
	 * Send goods back to a supplier (expired, damaged, short or at the wrong rate). An expired or damaged return takes the
	 * units that are held back in Stock out of their batch, and the supplier's payable falls by the same value in the one
	 * step; a short or rate-difference note has no stock, only a description, a quantity, a rate and the GST rate. Go
	 * works the tax on each line from the rate sent and takes the whole note off the bill.
	 */
	import {
		FormSheet,
		LineItemsEditor,
		Select,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { Icon, Plus } from '#lib/icons/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { rupeesToPaise, paiseToRupees, bpsToPercent } from '#lib/utils/money.ts';
	import { billsOfSupplierQuery, issueDebitNoteMutation } from '../queries';
	import {
		debitNoteFormSchema,
		RETURN_REASONS,
		returnTakesStock,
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

	// units leave a batch, so a stock return is limited to what is held back there; the other notes are an amount
	const columnsFor = (reason: string): LineColumn<DebitNoteLineForm>[] =>
		returnTakesStock(reason)
			? [
					{
						key: 'qty',
						label: 'Quantity returned',
						kind: 'integer',
						min: 1,
						max: (l) => l.held_qty
					},
					{ key: 'rate_rupees', label: 'Rate per unit', kind: 'money' }
				]
			: [
					{ key: 'description', label: 'What the note is for', kind: 'text' },
					{ key: 'qty', label: 'Quantity', kind: 'integer', min: 1 },
					{ key: 'rate_rupees', label: 'Amount per unit', kind: 'money' },
					{
						key: 'gst_rate_percent',
						label: 'GST rate (%)',
						kind: 'integer',
						max: 28,
						optional: true,
						hint: "As on the supplier's bill"
					}
				];
	const subOf = (l: DebitNoteLineForm): string | undefined =>
		l.batch_id
			? `${l.held_qty} held back${l.gst_rate_percent === undefined ? '' : ` · GST ${l.gst_rate_percent}%`}`
			: undefined;
	const total = (lines: DebitNoteLineForm[]) =>
		lines.reduce((s, l) => s + l.qty * rupeesToPaise(l.rate_rupees), 0);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Return goods to supplier"
	description="Issues a debit note. The supplier's payable falls, and expired or damaged stock leaves the godown, in one step."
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
		409: 'This return cannot be made: those units are not held back in Stock, or the note is more than the bill still owes.',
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
				() => form.values.reason,
				(v) => {
					const reason = v as typeof form.values.reason;
					// the lines of a stock return and of an amount-only note are different things: start again
					if (returnTakesStock(reason) !== returnTakesStock(form.values.reason))
						form.values.lines = [];
					form.values.reason = reason;
				}
			}
			error={form.errors.reason}
		/>
		<LineItemsEditor
			bind:lines={form.values.lines}
			columns={columnsFor(form.values.reason)}
			label="Goods returned"
			title={(l) => l.label || l.description || 'New line'}
			sub={subOf}
			error={form.errors.lines as string | undefined}
			testId="return-lines"
		>
			{#snippet adder()}
				{#if returnTakesStock(form.values.reason)}
					<BatchAdder
						onPick={(b) => {
							if (form.values.lines.some((l) => l.batch_id === b.batchId)) return;
							form.values.lines = [
								...form.values.lines,
								{
									product_id: b.productId,
									batch_id: b.batchId,
									label: `${b.productName} · batch ${b.batchNumber}`,
									description: b.productName,
									hsn: b.hsn ?? '',
									held_qty: b.held,
									gst_rate_percent:
										b.gstRateBps === undefined ? undefined : bpsToPercent(b.gstRateBps),
									qty: Math.min(1, b.held),
									rate_rupees: paiseToRupees(b.costPaise)
								}
							];
						}}
					/>
				{:else}
					<Button
						variant="secondary"
						size="sm"
						onclick={() =>
							(form.values.lines = [
								...form.values.lines,
								{
									product_id: '',
									batch_id: '',
									label: '',
									description: '',
									hsn: '',
									held_qty: 0,
									gst_rate_percent: undefined,
									qty: 1,
									rate_rupees: 0
								}
							])}
					>
						<Icon icon={Plus} size="xs" />
						Add a line
					</Button>
				{/if}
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
