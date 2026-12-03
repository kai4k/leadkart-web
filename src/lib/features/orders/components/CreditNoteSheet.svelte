<script lang="ts">
	/**
	 * Issue a credit note on an order's invoice (GOR-I6): the invoice lines it credits and, for each, the value before GST
	 * (the packs returned at the line's sale rate, or a correction). Go works out each line's CGST, SGST or IGST on the
	 * invoice's place of supply and stamps its HSN and rate; the browser never works out tax. A line past what it still
	 * stands for, or named twice, is refused under the lines (the form's `lines` field) and on that line.
	 */
	import { ValidationError } from '#lib/api/errors.ts';
	import { onLines } from '#lib/api/on-field.ts';
	import {
		FormSheet,
		LineItemsEditor,
		Select,
		TextareaField,
		type LineColumn
	} from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { fieldErrorCopy } from '#lib/utils/field-error-copy.ts';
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
		refusedLines,
		toCreditNoteBody
	} from '../view-models';

	type Props = {
		orderId: string;
		/** the order's invoice, whose lines are credited; undefined while it loads */
		invoice: Invoice | null | undefined;
		/** the notes already issued on it: what each line still stands for */
		notes: readonly CreditNote[] | undefined;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { orderId, invoice, notes, open = $bindable(false), onOpenChange }: Props = $props();

	const mutation = mintCreditNoteMutation();
	useResetOnChange(() => open, mutation);

	const choices = $derived(invoice ? creditLineChoices(invoice, notes ?? []) : []);
	// Go's refusal of a line, said on that line (by its place on the invoice)
	let refused = $state(new Map<number, string>());

	// the value first: the packs fill it as they are left, and a field never takes a value while it has focus
	const columns: LineColumn<CreditNoteLineForm>[] = [
		{
			key: 'value_rupees',
			label: 'Value credited, before GST',
			kind: 'money',
			max: (l) => paiseToRupees(l.open_paise),
			error: (l) => {
				const code = refused.get(l.line);
				return code === undefined ? undefined : fieldErrorCopy(code);
			}
		},
		{
			key: 'packs',
			label: 'Packs returned',
			kind: 'integer',
			min: 0,
			max: (l) => l.qty,
			optional: true,
			hint: "Fills the value at the line's sale rate",
			// returned packs at the line's sale rate are the value credited; a correction is typed as the value
			onChange: (l) => (l.value_rupees = paiseToRupees((l.packs ?? 0) * l.rate_paise))
		}
	];
	const subOf = (l: CreditNoteLineForm) => `${formatMoney(l.open_paise)} left to credit`;
	const beforeGst = (lines: readonly CreditNoteLineForm[]) =>
		lines.reduce((sum, l) => sum + rupeesToPaise(l.value_rupees), 0);
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="lg"
	title="Issue credit note"
	description="Credits lines of the invoice by their value before GST. The GST on each line is worked out on the invoice's place of supply."
	submitLabel="Issue credit note"
	schema={creditNoteFormSchema}
	initial={() => ({ reason: '', lines: [] })}
	onSubmit={async (v) => {
		refused = new Map();
		try {
			await mutation.mutateAsync({ id: orderId, req: toCreditNoteBody(v) });
		} catch (e) {
			// a line past what it still stands for, or not a line of the invoice: said under the lines and on that line
			if (e instanceof ValidationError) refused = refusedLines(e.fields, v.lines);
			throw onLines(e, 'lines');
		}
	}}
	formId="credit-note-form"
	validateOn="blur"
	errorLines={{ 404: 'This order has no invoice to credit.' }}
>
	{#snippet fields(form)}
		<LineItemsEditor
			bind:lines={form.values.lines}
			{columns}
			label="Lines credited"
			name="lines"
			title={(l) => l.label}
			sub={subOf}
			error={form.errors.lines as string | undefined}
			testId="credit-lines"
		>
			{#snippet adder()}
				<Select
					label="Add a line of the invoice"
					placeholder={invoice ? 'Choose an invoice line' : 'The invoice is loading'}
					disabled={!invoice}
					options={choices.filter((c) => !form.values.lines.some((l) => l.line === c.line))}
					bind:value={
						() => '',
						(picked) => {
							const c = choices.find((x) => x.value === picked);
							if (c) form.values.lines = [...form.values.lines, creditLineForm(c)];
						}
					}
				/>
			{/snippet}
			{#snippet summary()}
				{#if form.values.lines.length > 0}
					<p class="flex justify-between text-sm font-semibold">
						<span>Value before GST</span>
						<span class="tabular-nums">{formatMoney(beforeGst(form.values.lines))}</span>
					</p>
				{/if}
			{/snippet}
		</LineItemsEditor>
		<TextareaField
			label="Reason"
			name="reason"
			maxlength={1000}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
	{/snippet}
</FormSheet>
