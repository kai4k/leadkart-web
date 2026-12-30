<script lang="ts">
	/**
	 * Cancel an order. The dialog asks for the reason and, only when Go offers one (`held_money.choices`), what happens
	 * to the money that came in for it: kept as an advance or refunded, with how and when it was paid back. Nothing is
	 * preselected and no rule of what is allowed lives here: the options are Go's, a cancel Go cannot decide yet (cheques
	 * with the company, an invoice just issued) says why, and a choice Go asks for that the screen did not show reads the
	 * order again so it appears, with the reason still typed. A repeated press sends the same command id.
	 */
	import { resolve } from '$app/paths';
	import { ConflictError, ValidationError } from '#lib/api/api-errors.ts';
	import { FormDialog, TextareaField } from '#lib/components/form/index.ts';
	import MoneyChoiceFields from '#lib/components/form/MoneyChoiceFields.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Alert } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { MONEY_CHOICE_LABEL, moneyBlockedNote } from '#lib/features/credit/index.ts';
	import { useResetOnChange } from '#lib/hooks/use-reset-on-change.svelte.ts';
	import { businessDay } from '#lib/utils/business-time.ts';
	import { createCommandSubmit } from '#lib/api/command-submit.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { cancelOrderMutation } from '../queries';
	import { cancelOrderFormSchema, type CancelOrderBody, type OrderDto } from '../schemas';
	import { CHEQUE_IN_HAND_LABEL, cancelEffect, heldMoneyHeading } from '../view-models';

	type Props = {
		order: Pick<OrderDto, 'id' | 'state' | 'held_money'>;
		open: boolean;
		onOpenChange: (open: boolean) => void;
	};
	let { order, open = $bindable(false), onOpenChange }: Props = $props();

	const cancel = cancelOrderMutation();
	useResetOnChange(() => open, cancel);
	// one id per submit: a press sent again after a lost answer cancels once, a changed form is a new command
	const submit = createCommandSubmit(cancel, () => open);

	const held = $derived(order.held_money);
	const options = $derived(
		(held?.choices ?? []).map((value) => ({ value, label: MONEY_CHOICE_LABEL[value] }))
	);
	// what stops Go deciding the money now, in its own words
	const note = $derived(moneyBlockedNote(held?.blocked_by));
	const canRefund = $derived(session.canAny(P.ordersPaymentsRecord));
	const schema = cancelOrderFormSchema(() => options.length > 0);
	const initial = () => ({
		reason: '',
		money: '',
		refund_method: 'neft',
		refund_reference: '',
		refund_day: businessDay(new Date())
	});

	// the cheques Go listed when it refused: each opens in the register, by where it stands
	let refusal = $state<unknown>();
	useResetOnChange(() => open, { reset: () => (refusal = undefined) });
	// a caller who may cancel but not read payments is not told of the money; Go asks for its choice all the same
	const moneyUnseen = $derived(
		!held && refusal instanceof ValidationError && refusal.fields.money !== undefined
	);
	const cheques = $derived(refusal instanceof ConflictError ? (refusal.chequesInHand ?? []) : []);
	const chequePath = (c: (typeof cheques)[number]) =>
		resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', {
			view: c.status === 'deposited' ? 'in-clearing' : 'to-deposit',
			id: c.id
		});

	/** Go answers 422 `money` `not_allowed` when no money is on the order any more: said in words that tell what to do. */
	function said(e: unknown): unknown {
		if (e instanceof ValidationError && e.fields.money === 'not_allowed') {
			return new ValidationError(
				{ ...e.fields, money: 'form.errors.moneyGone' },
				e.status,
				e.detail,
				e.traceId
			);
		}
		return e;
	}
</script>

<FormDialog
	bind:open
	{onOpenChange}
	title="Cancel this order"
	description={cancelEffect(order.state)}
	submitLabel="Cancel order"
	submitVariant="destructive"
	{schema}
	{initial}
	formId="cancel-order-form"
	errorLines={{
		403: 'You cannot refund this money. Keep it as an advance, or ask someone who records payments.',
		404: 'This order is no longer available to you.'
	}}
	onSubmit={async (v) => {
		const body: CancelOrderBody = {
			reason: v.reason.trim(),
			...(options.length > 0 && v.money !== ''
				? {
						money: v.money as 'keep_as_advance' | 'refund',
						...(v.money === 'refund'
							? {
									refund: {
										method: v.refund_method as NonNullable<CancelOrderBody['refund']>['method'],
										reference: v.refund_reference || undefined,
										refunded_on: v.refund_day
									}
								}
							: {})
					}
				: {})
		};
		refusal = undefined;
		try {
			await submit({ id: order.id, body });
		} catch (e) {
			refusal = e;
			throw said(e);
		}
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
		{#if moneyUnseen}
			<Alert variant="tray" tone="warning" role="note" data-testid="cancel-money-unseen">
				Money is on this order, and you cannot see payments: ask someone who sees payments to cancel
				it.
			</Alert>
		{/if}
		{#if held}
			<MoneyChoiceFields
				heading={heldMoneyHeading(held.amount_paise)}
				{options}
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
		{#if cheques.length > 0}
			<div class="stack stack-tight" data-testid="cancel-cheques">
				<p class="text-muted-foreground text-meta">These cheques are still with you:</p>
				{#each cheques as c (c.id)}
					<Alert variant="tray" tone="warning" role="note">
						<ListRow href={chequePath(c)}>
							{#snippet title()}Cheque {c.number}{/snippet}
							{#snippet sub()}{CHEQUE_IN_HAND_LABEL[c.status]}{/snippet}
							{#snippet amount()}{formatMoney(c.amountPaise)}{/snippet}
						</ListRow>
					</Alert>
				{/each}
			</div>
		{/if}
	{/snippet}
</FormDialog>
