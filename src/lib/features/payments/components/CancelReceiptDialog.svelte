<script lang="ts">
	/**
	 * Cancel a receipt. The receipt keeps its number and the bills it paid owe again. When the receipt is the token of an
	 * order, Go offers what the order does (`cancel.order_choices`: keep it without a token, send it back to its quotation,
	 * cancel it) and, for a cancelled order with other money on it, what happens to that money (`cancel.money`). Nothing is
	 * preselected and no rule of what is allowed lives here: a choice Go no longer offers is refused, the receipt and its
	 * order are read again so the dialog shows the choices of now, and the reason stays typed. A repeated press sends the
	 * same command id.
	 */
	import { FormDialog, RadioGroup, RadioItem, TextareaField } from '#lib/components/form/index.ts';
	import MoneyChoiceFields from '#lib/components/form/MoneyChoiceFields.svelte';
	import { P, session } from '#lib/features/auth/index.ts';
	import {
		cancelReceiptMutation,
		MONEY_CHOICE_LABEL,
		moneyBlockedNote,
		ORDER_CHOICE_HINT,
		ORDER_CHOICE_LABEL,
		type CancelReceiptBody,
		type Receipt
	} from '#lib/features/credit/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { cancelReceiptFormSchema } from '../schemas';

	type Props = {
		receipt: Pick<
			Receipt,
			| 'id'
			| 'number'
			| 'amount_paise'
			| 'on_account_paise'
			| 'refunded_paise'
			| 'earmark'
			| 'cancel'
		>;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { receipt, open = $bindable(false), onOpenChange }: Props = $props();

	const cancel = cancelReceiptMutation();
	useResetOnChange(() => open, cancel);
	const submit = createCommandSubmit(cancel, () => open);

	const choices = $derived(receipt.cancel?.order_choices ?? []);
	const money = $derived(receipt.cancel?.money);
	const moneyOptions = $derived(
		(money?.choices ?? []).map((value) => ({ value, label: MONEY_CHOICE_LABEL[value] }))
	);
	const note = $derived(moneyBlockedNote(money?.blocked_by));
	const canRefund = $derived(session.canAny(P.ordersPaymentsRecord));
	// the order's other money is asked about only when the order is cancelled too
	const schema = cancelReceiptFormSchema(
		() => choices.length > 0,
		() => moneyOptions.length > 0
	);
	const initial = () => ({
		reason: '',
		order: '',
		money: '',
		refund_method: 'neft',
		refund_reference: '',
		refund_day: businessDay(new Date())
	});
	// what the invoice owes again is what of the receipt was set against it, not the whole receipt
	const applied = $derived(
		receipt.amount_paise - receipt.on_account_paise - receipt.refunded_paise
	);
	const what = $derived(
		receipt.earmark === 'applied' && applied > 0
			? `The invoice will owe ${formatMoney(applied)} again. The receipt keeps its number.`
			: 'The bills it paid will owe again. The receipt keeps its number.'
	);
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title={`Cancel ${receipt.number}`}
	description={what}
	submitLabel="Cancel receipt"
	submitVariant="destructive"
	{schema}
	{initial}
	formId="cancel-receipt-form"
	errorLines={{
		403: 'You cannot cancel this receipt. Ask someone who records payments.',
		404: 'This receipt is no longer available to you.'
	}}
	onSubmit={async (v) => {
		const order =
			choices.length > 0 ? (v.order as NonNullable<CancelReceiptBody['order']>) : undefined;
		const withMoney = order === 'cancel_order' && moneyOptions.length > 0 && v.money !== '';
		const body: CancelReceiptBody = {
			reason: v.reason.trim(),
			...(order ? { order } : {}),
			...(withMoney
				? {
						money: v.money as NonNullable<CancelReceiptBody['money']>,
						...(v.money === 'refund'
							? {
									refund: {
										method: v.refund_method as NonNullable<CancelReceiptBody['refund']>['method'],
										reference: v.refund_reference || undefined,
										refunded_on: v.refund_day
									}
								}
							: {})
					}
				: {})
		};
		await submit({ id: receipt.id, body });
	}}
>
	{#snippet fields(form)}
		<TextareaField
			label="Why is it cancelled?"
			name="reason"
			required
			maxlength={500}
			bind:value={form.values.reason}
			error={form.errors.reason}
		/>
		{#if choices.length > 0}
			<RadioGroup
				label="What happens to its order?"
				bind:value={form.values.order}
				name="order"
				required
				error={form.errors.order}
			>
				{#each choices as c (c)}
					<RadioItem value={c} label={ORDER_CHOICE_LABEL[c]} hint={ORDER_CHOICE_HINT[c]} />
				{/each}
			</RadioGroup>
			{#if form.values.order === 'cancel_order' && money && (moneyOptions.length > 0 || note)}
				<MoneyChoiceFields
					heading={`${formatMoney(money.amount_paise)} more is on the order`}
					options={moneyOptions}
					{note}
					{canRefund}
					bind:money={form.values.money}
					bind:method={form.values.refund_method}
					bind:reference={form.values.refund_reference}
					bind:refundedOn={form.values.refund_day}
					error={form.errors.money}
					errors={form.errors}
				/>
			{/if}
		{/if}
	{/snippet}
</FormDialog>
