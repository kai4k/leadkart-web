<script lang="ts">
	/**
	 * Pay money back to a customer: what is on a receipt's account (an advance, `from.kind === 'receipt'`) or what an
	 * overpaid invoice holds (`from.kind === 'order'`, sent to its order as a payment of kind refund). The amount starts
	 * at the most that can be paid back and may be lowered. Go decides what is refused: the amount on the amount, the day
	 * on the day, anything else (nothing to refund, the order still settling) in the banner.
	 */
	import { onField, onFieldNames } from '#lib/api/on-field.ts';
	import { FormSheet, NumberInput, TextareaField } from '#lib/components/form/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { paiseToRupees, rupeesToPaise } from '#lib/utils/money.ts';
	import { refundAdvanceMutation, refundOrderMutation } from '../queries';
	import { refundFormSchema, type RefundAdvanceBody } from '../schemas';
	import type { RecordRefundSheetProps } from '../lazy';
	import RefundFields from '#lib/components/form/RefundFields.svelte';

	let {
		open = $bindable(false),
		onOpenChange,
		from,
		customerName,
		maxPaise
	}: RecordRefundSheetProps = $props();

	const advance = refundAdvanceMutation(() => from.id);
	const order = refundOrderMutation(() => from.id);
	useResetOnChange(() => open, advance);
	useResetOnChange(() => open, order);
	// one id per submit: a press sent again after a lost answer pays it back once, a changed form is a new one
	const submitAdvance = createCommandSubmit(advance, () => open);
	const submitOrder = createCommandSubmit(order, () => open);
	const schema = refundFormSchema(() => maxPaise);

	// what each kind of source sends: a receipt's refund is dated `refunded_on`, an order's `paid_on` (never
	// `received_at`: Go takes the day it was paid back, and answers the day's refusals under that name)
	const sends = {
		receipt: (req: RefundAdvanceBody) => submitAdvance({ req }),
		order: (req: RefundAdvanceBody) => {
			const body = {
				kind: 'refund' as const,
				method: req.method,
				amount_paise: req.amount_paise,
				external_reference: req.reference,
				paid_on: req.refunded_on,
				notes: req.notes
			};
			return submitOrder({ req: body });
		}
	};
	const initial = () => ({
		amount_rupees: paiseToRupees(maxPaise),
		method: 'neft' as const,
		reference: '',
		refunded_on: businessDay(new Date()),
		notes: ''
	});
</script>

<FormSheet
	bind:open
	{onOpenChange}
	size="md"
	title="Refund"
	description={`${customerName} · at most ${formatMoney(maxPaise)}`}
	submitLabel="Refund"
	{schema}
	{initial}
	onSubmit={async (v) => {
		const req: RefundAdvanceBody = {
			amount_paise: rupeesToPaise(v.amount_rupees),
			method: v.method,
			reference: v.reference || undefined,
			refunded_on: v.refunded_on,
			notes: v.notes || undefined
		};
		try {
			await sends[from.kind](req);
		} catch (e) {
			throw onField(onFieldNames(e, { paid_on: 'refunded_on' }), {
				exceeds_credit: 'amount_rupees',
				payment_duplicate_reference: 'reference',
				date_in_future: 'refunded_on',
				applied_before_document: 'refunded_on'
			});
		}
	}}
	formId="record-refund-form"
	validateOn="blur"
	errorLines={{ 404: 'This was not found.' }}
>
	{#snippet fields(form)}
		<NumberInput
			label="Amount"
			name="amount_rupees"
			prefix="₹"
			min={0}
			precision={2}
			required
			hint={`At most ${formatMoney(maxPaise)}`}
			bind:value={
				() => form.values.amount_rupees || null, (v) => (form.values.amount_rupees = v ?? 0)
			}
			error={form.errors.amount_rupees}
		/>
		<RefundFields
			bind:method={
				() => form.values.method as string,
				(v) => (form.values.method = v as typeof form.values.method)
			}
			bind:reference={form.values.reference}
			bind:refundedOn={form.values.refunded_on}
			errors={form.errors}
		/>
		<TextareaField
			label="Notes"
			name="notes"
			maxlength={2000}
			bind:value={form.values.notes}
			error={form.errors.notes}
		/>
	{/snippet}
</FormSheet>
