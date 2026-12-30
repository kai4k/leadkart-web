<script lang="ts">
	/**
	 * One deposit slip, in the detail pane: the bank account, its cheques and the total. A draft is deposited in one step
	 * (every cheque on it moves to "in clearing" together); once the bank has cleared them, one step clears every cheque
	 * still in clearing, so a bounced one is handled on its own cheque first. Needs `orders.cheques.reconcile`.
	 */
	import { createRowSubmit } from '#lib/api/command-submit.ts';
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ConfirmButton from '#lib/components/feedback/ConfirmButton.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { resolve } from '$app/paths';
	import LazyComponent from '#lib/components/layout/LazyComponent.svelte';
	import { loadDocumentActions } from '#lib/features/documents/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { describeError } from '#lib/api/api-errors.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { depositSlipMutation, depositSlipQuery } from '../queries';
	import { chequeSection, chequeStateView, slipStateView } from '../view-models';
	import SlipChequesSheet from './SlipChequesSheet.svelte';
	import SlipClearDialog from './SlipClearDialog.svelte';

	let { id }: { id: string } = $props();

	const detail = depositSlipQuery(() => id);
	const canReconcile = $derived(session.canAny(P.ordersChequesReconcile));
	const deposit = depositSlipMutation();
	const submitDeposit = createRowSubmit(deposit, () => detail.data);
	const failure = $derived(deposit.error ? describeError(deposit.error) : undefined);

	let dialog = $state<'cheques' | 'clear' | null>(null);
	const close = (o: boolean) => {
		if (!o) dialog = null;
	};
</script>

<QueryState query={detail} noun="deposit slip" notFound="This deposit slip is no longer available.">
	{#snippet children(s)}
		{@const state = slipStateView(s.state)}
		{@const inClearing = (s.cheques ?? []).some((c) => c.state === 'deposited')}
		<DetailPane testId="slip-detail" footer={slipFooter}>
			{#snippet title()}<span data-testid="slip-title">{s.number_display}</span>{/snippet}
			{#snippet meta()}<p>{s.bank_label}</p>{/snippet}
			{#snippet badge()}<Badge variant={state.variant}>{state.label}</Badge>{/snippet}

			<DescriptionList
				items={[
					{ label: 'Bank account', value: s.bank_label },
					{ label: 'Cheques', value: String(s.cheque_count) },
					{ label: 'Total', value: formatMoney(s.total_paise) },
					{ label: 'Deposited', value: s.deposit_on ? formatDate(s.deposit_on) : null }
				].filter((f) => f.value)}
			/>

			{#if failure}<Alert variant="destructive">{failure}</Alert>{/if}

			<section
				class="stack stack-tight"
				aria-label="Cheques on this slip"
				data-testid="slip-cheques"
			>
				<h3 class="h6">Cheques</h3>
				{#each s.cheques ?? [] as c (c.cheque_id)}
					{@const cs = chequeStateView(c.state)}
					<ListRow
						href={resolve('/(app)/payments/[view=paymentview]/[[id=uuid]]', {
							view: chequeSection(c.state),
							id: c.cheque_id
						})}
					>
						{#snippet title()}{c.drawer_name}{/snippet}
						{#snippet sub()}{c.drawee_bank} · {c.number} · dated {formatDate(
								c.cheque_date
							)}{/snippet}
						{#snippet meta()}<Badge variant={cs.variant} size="sm">{cs.label}</Badge>{/snippet}
						{#snippet amount()}{formatMoney(c.amount_paise)}{/snippet}
					</ListRow>
				{/each}
			</section>
		</DetailPane>

		{#snippet slipFooter()}
			<LazyComponent
				load={loadDocumentActions}
				props={{
					source: { kind: 'deposit-slip', id },
					title: 'Deposit slip',
					number: s.number_display,
					canShare: false
				}}
			/>
			{#if canReconcile && s.state === 'draft'}
				<Button variant="ghost" onclick={() => (dialog = 'cheques')}>Change cheques</Button>
				<ConfirmButton
					label="Deposit slip"
					description="Every cheque on the slip is recorded as given to the bank. This cannot be undone."
					loading={deposit.isPending}
					onConfirm={() => void submitDeposit({ id }).catch(() => {})}
				/>
			{:else if canReconcile && inClearing}
				<Button onclick={() => (dialog = 'clear')}>Clear cheques</Button>
			{/if}
		{/snippet}

		{#if canReconcile && s.state === 'draft'}
			<SlipChequesSheet slip={s} open={dialog === 'cheques'} onOpenChange={close} />
		{/if}
		{#if canReconcile && inClearing}
			<SlipClearDialog slip={s} open={dialog === 'clear'} onOpenChange={close} />
		{/if}
	{/snippet}
</QueryState>
