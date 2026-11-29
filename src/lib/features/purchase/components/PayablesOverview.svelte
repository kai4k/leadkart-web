<script lang="ts">
	/**
	 * What you owe, by how late it is: the pane beside the payables list while no bill is open. Each tile counts the bills
	 * in one age band (days past their due date) and what they add up to; red is only for what is overdue. The list
	 * beside it is every bill still owing, oldest first.
	 */
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { Button } from '#lib/components/ui/index.ts';
	import { P, session } from '#lib/features/auth/index.ts';
	import { createDialogState } from '#lib/hooks/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { ageingQuery } from '../queries';
	import PaymentFormSheet from './PaymentFormSheet.svelte';

	const query = ageingQuery();
	const pay = createDialogState();
	const mayPay = $derived(session.canAny(P.purchasePaymentsRecord));

	const BANDS = [
		{ key: 'not_due', label: 'Not due yet', accent: 'neutral' },
		{ key: 'due_soon', label: 'Due within a week', accent: 'warning' },
		{ key: 'days_1_15', label: '1 to 15 days late', accent: 'danger' },
		{ key: 'days_16_30', label: '16 to 30 days late', accent: 'danger' },
		{ key: 'days_31_60', label: '31 to 60 days late', accent: 'danger' },
		{ key: 'over_60', label: 'Over 60 days late', accent: 'danger' }
	] as const;
</script>

<div class="stack p-4" data-testid="payables-overview">
	<div class="flex items-center justify-between gap-2">
		<h2 class="h5">Payables</h2>
		{#if mayPay}<Button onclick={() => pay.show()}>Pay supplier</Button>{/if}
	</div>
	<QueryState {query} noun="payables ageing">
		{#snippet children(a)}
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				{#each BANDS as band (band.key)}
					<StatCard
						label={band.label}
						value={formatMoney(a[band.key].amount_paise)}
						timeframe="Right now"
						hint={`${a[band.key].count} ${a[band.key].count === 1 ? 'bill' : 'bills'}`}
						accent={a[band.key].count > 0 ? band.accent : 'neutral'}
					/>
				{/each}
			</div>
		{/snippet}
	</QueryState>
	<PaymentFormSheet bind:open={pay.open} onOpenChange={pay.onOpenChange} />
</div>
