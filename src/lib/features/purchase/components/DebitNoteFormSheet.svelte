<script lang="ts">
	/**
	 * Send goods back to a supplier (expired, damaged, short or at the wrong rate). An expired or damaged return takes the
	 * units that are held back in Stock out of their batch, and the supplier's payable falls by what was billed of them in
	 * the one step. A short or rate-difference note is against a bill: each line names the line of the bill it is about. Go
	 * stamps every line's rate, HSN, GST and the tax by head, so a line says only what goes back (a rate-difference line
	 * also says the difference per unit). The note is taken off the bill; what the bill no longer owes is held as credit, and
	 * free or unbilled units go back with no money.
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { onField } from '#lib/api/on-field.ts';
	import {
		DatePicker,
		FormSheet,
		Select,
		TextareaField,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import LineAdder from '#lib/components/form/LineAdder.svelte';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import MissingFieldNote, { saidByNote } from '#lib/components/feedback/MissingFieldNote.svelte';
	import { session } from '#lib/features/auth/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { rupeesToPaise } from '#lib/utils/money.ts';
	import { billQuery, billsOfSupplierQuery, issueDebitNoteMutation } from '../queries';
	import {
		debitNoteFormSchema,
		RETURN_REASONS,
		returnTakesStock,
		type DebitNoteLineForm,
		type PurchaseBillDto
	} from '../schemas';
	import { billLineChoices, toDebitNoteBody } from '../view-models';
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
	const submit = createCommandSubmit(issue, () => open);

	let supplier = $state('');
	let billId = $state('');
	$effect(() => {
		if (!open) return;
		supplier = bill?.supplier_id ?? '';
		billId = bill?.id ?? '';
	});
	const bills = billsOfSupplierQuery(() => supplier);
	// the lines of the chosen bill, for a note that is about one of them
	const chosenBill = billQuery(() => billId);

	// units leave a batch, so a stock return is limited to what is held back there; the other notes name a bill line
	const columnsFor = (reason: string): LineColumn<DebitNoteLineForm>[] =>
		returnTakesStock(reason)
			? [
					{
						key: 'qty',
						label: 'Quantity returned',
						kind: 'integer',
						min: 1,
						max: (l) => l.held_qty
					}
				]
			: [
					{
						key: 'qty',
						label: reason === 'short' ? 'Quantity short' : 'Quantity',
						kind: 'integer',
						min: 1,
						max: (l) => l.held_qty
					},
					...(reason === 'rate_difference'
						? [{ key: 'rate_rupees', label: 'Difference per unit', kind: 'money' } as const]
						: [])
				];
	const subOf = (l: DebitNoteLineForm): string | undefined =>
		l.batch_id
			? `${l.held_qty} held back`
			: l.bill_line_no > 0
				? `${l.held_qty} billed`
				: undefined;
	const difference = (lines: DebitNoteLineForm[]) =>
		lines.reduce((s, l) => s + l.qty * rupeesToPaise(l.rate_rupees), 0);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Return goods to supplier"
	description="Issues a debit note. The supplier's payable falls at once, and expired or damaged stock leaves the godown once the return is confirmed."
	submitLabel="Return goods"
	schema={debitNoteFormSchema}
	initial={() => ({
		supplier_id: bill?.supplier_id ?? '',
		bill_id: bill?.id ?? '',
		reason: 'expired' as const,
		note_date: '',
		reason_text: '',
		lines: []
	})}
	onSubmit={async (v) => {
		try {
			const made = await submit({ body: toDebitNoteBody(v) });
			if (made) onCreated?.(made.id);
		} catch (e) {
			// a batch the supplier did not send, a short or rate-difference line without its bill line: said on the lines
			throw onField(e, { batch_not_from_supplier: 'lines', bill_line_required: 'lines' });
		}
	}}
	says={saidByNote}
	formId="debit-note-form"
	validateOn="blur"
	errorLines={{
		409: 'This return cannot be made: those units are not held back in Stock, or were not received or billed, or were already returned.',
		404: 'That supplier, bill or batch was not found.'
	}}
>
	{#snippet fields(form)}
		<!-- a refusal for a field a record misses (the company's GSTIN, a medicine's GST rate) names it and its record -->
		<MissingFieldNote
			error={issue.error}
			caps={session.capabilities}
			inTenantContext={session.inTenantContext}
		/>
		<SupplierSelect
			value={form.values.supplier_id}
			onChange={(id) => {
				supplier = id;
				billId = '';
				form.values.supplier_id = id;
				form.values.bill_id = '';
			}}
			disabled={Boolean(bill)}
			error={form.errors.supplier_id}
		/>
		{#if form.values.supplier_id}
			<QueryState query={bills} noun="this supplier's bills">
				{#snippet children(known)}
					<Select
						label="Against bill"
						hint={returnTakesStock(form.values.reason)
							? 'Optional: the bill the goods came on'
							: 'The bill the note is about'}
						placeholder="No bill"
						required={!returnTakesStock(form.values.reason)}
						options={known.map((b) => ({
							value: b.id,
							label: `${b.number} · invoice ${b.invoice_no}`
						}))}
						bind:value={
							() => form.values.bill_id,
							(id) => {
								if (id !== form.values.bill_id && !returnTakesStock(form.values.reason))
									form.values.lines = [];
								billId = id;
								form.values.bill_id = id;
							}
						}
						error={form.errors.bill_id}
					/>
				{/snippet}
			</QueryState>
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
					// the lines of a stock return and of a bill-line note are different things: start again
					if (returnTakesStock(reason) !== returnTakesStock(form.values.reason))
						form.values.lines = [];
					form.values.reason = reason;
				}
			}
			error={form.errors.reason}
		/>
		<DatePicker
			label="Note date"
			name="note_date"
			hint="Today when left empty"
			bind:valueString={() => form.values.note_date ?? '', (v) => (form.values.note_date = v)}
			error={form.errors.note_date}
		/>
		<TextareaField
			label="Details"
			name="reason_text"
			maxlength={500}
			hint="Printed on the debit note; the reason above is used when empty"
			bind:value={form.values.reason_text}
			error={form.errors.reason_text}
		/>
		<LineItemsEditor
			bind:lines={form.values.lines}
			columns={columnsFor(form.values.reason)}
			label="Goods returned"
			title={(l) => l.label || 'New line'}
			sub={subOf}
			name="lines"
			errors={form.errors}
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
									bill_line_no: 0,
									label: `${b.productName} · batch ${b.batchNumber}`,
									held_qty: b.held,
									qty: Math.min(1, b.held),
									rate_rupees: 0
								}
							];
						}}
					/>
				{:else}
					{#snippet lineOfBill(chosen: PurchaseBillDto | undefined)}
						{@const choices = chosen ? billLineChoices(chosen, form.values.reason) : []}
						<LineAdder
							label="Add a line of the bill"
							placeholder={form.values.bill_id ? 'Choose a bill line' : 'Pick the bill first'}
							disabled={!form.values.bill_id}
							options={choices.filter(
								(c) => !form.values.lines.some((l) => String(l.bill_line_no) === c.value)
							)}
							onAdd={(no) => {
								const c = choices.find((x) => x.value === no);
								if (!c) return;
								form.values.lines = [
									...form.values.lines,
									{
										product_id: '',
										batch_id: '',
										bill_line_no: Number(c.value),
										label: c.label,
										held_qty: c.qty,
										qty: 1,
										rate_rupees: 0
									}
								];
							}}
						/>
					{/snippet}
					{#if form.values.bill_id}
						<QueryState query={chosenBill} noun="the bill's lines">
							{#snippet children(chosen)}
								{@render lineOfBill(chosen)}
							{/snippet}
						</QueryState>
					{:else}
						{@render lineOfBill(undefined)}
					{/if}
				{/if}
			{/snippet}
			{#snippet summary()}
				{#if form.values.reason === 'rate_difference' && form.values.lines.length > 0}
					<p class="flex justify-between text-sm font-semibold">
						<span>Difference before GST</span>
						<span class="tabular-nums">{formatMoney(difference(form.values.lines))}</span>
					</p>
				{/if}
			{/snippet}
		</LineItemsEditor>
	{/snippet}
</FormSheet>
