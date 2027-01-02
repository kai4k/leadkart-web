<script lang="ts">
	/**
	 * Issue a credit note on an order's invoice (GOR-I6), a return or a value correction. A return names the shipped
	 * batch, the packs and their condition (Go values the units, puts saleable packs back into stock and holds expired or
	 * damaged ones); a correction types the value before GST. Go works out each line's CGST, SGST or IGST on the
	 * invoice's place of supply and stamps its HSN and rate; the browser never works out tax. What each line still
	 * stands for is the invoice less the notes already issued, so lines are offered only once BOTH are read (loading,
	 * failed with a retry, or no invoice, each said as such). A line past what it still stands for, or named twice, is
	 * refused on that line's first row (the form's `lines`, `line-errors.ts`).
	 */
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { onLines } from '#lib/api/on-field.ts';
	import { QueryState, type QueryLike } from '#lib/components/feedback/index.ts';
	import { FormSheet, TextareaField, type LineColumn } from '#lib/components/form/index.ts';
	import LineAdder from '#lib/components/form/LineAdder.svelte';
	import LineItemsEditor from '#lib/components/form/LineItemsEditor.svelte';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import { mintCreditNoteMutation } from '../queries';
	import {
		creditNoteFormSchema,
		type CreditNote,
		type CreditNoteLineForm,
		type Invoice
	} from '../schemas';
	import {
		creditLineChoices,
		creditLineForm,
		creditSentRow,
		toCreditNoteBody
	} from '../view-models';

	type Props = {
		orderId: string;
		/** the read of the order's invoice, whose lines are credited (null: the order has none) */
		invoice: QueryLike<Invoice | null>;
		/** the read of the notes already issued on it: what each line still stands for */
		notes: QueryLike<readonly CreditNote[]>;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { orderId, invoice, notes, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = mintCreditNoteMutation();
	useResetOnChange(() => open, mutation);
	const submit = createCommandSubmit(mutation, () => open);

	const columns: LineColumn<CreditNoteLineForm>[] = [
		{
			key: 'value_rupees',
			label: 'Value credited, before GST',
			kind: 'money',
			max: (l) => paiseToRupees(l.open_paise),
			when: (l) => !l.batch_id
		},
		{
			key: 'packs',
			label: 'Packs returned',
			kind: 'integer',
			min: 1,
			max: (l) => l.qty,
			when: (l) => Boolean(l.batch_id),
			hint: 'Valued at what the invoice charged for these units'
		},
		{
			key: 'condition',
			label: 'Condition',
			kind: 'select',
			when: (l) => Boolean(l.batch_id),
			options: [
				{ value: 'saleable', label: 'Saleable' },
				{ value: 'expired', label: 'Expired' },
				{ value: 'damaged', label: 'Damaged' }
			]
		}
	];
	const subOf = (l: CreditNoteLineForm) =>
		l.free
			? `${l.qty} free packs can be returned (no money back)`
			: l.batch_id
				? `${l.qty} packs can be returned`
				: `${formatMoney(l.open_paise)} left to credit`;
	const beforeGst = (lines: readonly CreditNoteLineForm[]) =>
		lines.reduce((sum, l) => sum + rupeesToPaise(l.value_rupees), 0);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Credit note or return"
	description="Takes back returned goods, or credits a line's value before GST as a correction. The GST on each line is worked out on the invoice's place of supply."
	submitLabel="Issue credit note"
	schema={creditNoteFormSchema}
	initial={() => ({ reason: '', lines: [] })}
	onSubmit={async (v) => {
		try {
			await submit({ id: orderId, req: toCreditNoteBody(v) });
		} catch (e) {
			throw onLines(e, 'lines', (sent) => creditSentRow(v, sent));
		}
	}}
	formId="credit-note-form"
	validateOn="blur"
	errorLines={{ 404: 'This order has no invoice to credit.' }}
>
	{#snippet fields(form)}
		<QueryState query={invoice} noun="the invoice" isEmpty={(inv) => inv === null}>
			{#snippet empty()}
				<p class="text-muted-foreground text-sm">This order has no invoice to credit.</p>
			{/snippet}
			{#snippet children(inv)}
				<QueryState query={notes} noun="the credit notes already issued">
					{#snippet children(issued)}
						{@const choices = inv ? creditLineChoices(inv, issued) : []}
						<LineItemsEditor
							bind:lines={form.values.lines}
							{columns}
							label="Lines credited"
							name="lines"
							title={(l) => l.label}
							sub={subOf}
							errors={form.errors}
							testId="credit-lines"
						>
							{#snippet adder()}
								<LineAdder
									label="Add a line of the invoice"
									placeholder="Choose an invoice line"
									options={choices.filter((c) => {
										// a line is either returned or corrected, and corrected once
										const rows = form.values.lines.filter((l) => l.line === c.line);
										return c.batch_id ? rows.every((l) => l.batch_id) : rows.length === 0;
									})}
									onAdd={(picked) => {
										const c = choices.find((x) => x.value === picked);
										if (c) form.values.lines = [...form.values.lines, creditLineForm(c)];
									}}
								/>
							{/snippet}
							{#snippet summary()}
								{#if form.values.lines.some((l) => !l.batch_id)}
									<p class="flex justify-between text-sm font-semibold">
										<span>Value corrected, before GST</span>
										<span class="tabular-nums">{formatMoney(beforeGst(form.values.lines))}</span>
									</p>
								{/if}
							{/snippet}
						</LineItemsEditor>
					{/snippet}
				</QueryState>
			{/snippet}
		</QueryState>
		<TextareaField
			label="Reason"
			name="reason"
			maxlength={1000}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormSheet>
