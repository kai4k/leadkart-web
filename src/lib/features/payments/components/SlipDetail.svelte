<script lang="ts">
	/**
	 * One deposit slip, in the detail pane: the bank account, its cheques and the total. A draft is deposited in one step
	 * (every cheque on it moves to "in clearing" together); once the bank has cleared them, one step clears every cheque
	 * still in clearing, so a bounced one is handled on its own cheque first. Needs `orders.cheques.reconcile`.
	 */
	import DetailPane from '#lib/components/layout/DetailPane.svelte';
	import QueryState from '#lib/components/feedback/QueryState.svelte';
	import ListRow from '#lib/components/data/ListRow.svelte';
	import { Alert, Badge, Button, DescriptionList } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { describeError } from '#lib/api/errors.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { clearSlipMutation, depositSlipMutation, depositSlipQuery } from '../queries';
	import { chequeStateView, slipStateView } from '../view-models';

	let { id }: { id: string } = $props();

	const detail = depositSlipQuery(() => id);
	const canReconcile = $derived(session.canAny(P.ordersChequesReconcile));
	const deposit = depositSlipMutation();
	const clear = clearSlipMutation();
	const busy = $derived(deposit.isPending || clear.isPending);
	const failure = $derived(
		deposit.error || clear.error ? describeError(deposit.error ?? clear.error) : undefined
	);
</script>

<QueryState query={detail} noun="deposit slip" notFound="This deposit slip is no longer available.">
	{#snippet children(s)}
		{@const state = slipStateView(s.state)}
		{@const inClearing = (s.cheques ?? []).some((c) => c.state === 'deposited')}
		<DetailPane
			testId="slip-detail"
			footer={canReconcile && (s.state === 'draft' || inClearing) ? slipFooter : undefined}
		>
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
					<ListRow>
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
			{#if s.state === 'draft'}
				<Button loading={busy} onclick={() => deposit.mutate({ id })}>Deposit slip</Button>
			{:else if inClearing}
				<Button loading={busy} onclick={() => clear.mutate({ id })}>Clear all cheques</Button>
			{/if}
		{/snippet}
	{/snippet}
</QueryState>
