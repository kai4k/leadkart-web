<script lang="ts">
	/**
	 * What you owe, by how late it is: the pane beside the payables list while no bill is open. Each tile counts the bills
	 * in one age band (days past their due date) and what they add up to; red is only for what is overdue. The bands do
	 * not overlap: Go counts "due within a week" inside "not due yet", so the "due later" tile is the rest. The list
	 * beside it is every bill still owing, oldest first. Paying is the section's one action (its header button).
	 */
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import { QueryState } from '#lib/components/feedback/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { ageingQuery } from '../queries';
	import { ageingBands } from '../view-models';

	const query = ageingQuery();
</script>

<div class="stack p-4" data-testid="payables-overview">
	<h2 class="h5">Payables</h2>
	<QueryState {query} noun="payables ageing">
		{#snippet children(a)}
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				{#each ageingBands(a) as band (band.key)}
					<StatCard
						label={band.label}
						value={formatMoney(band.amount_paise)}
						timeframe="Right now"
						hint={`${band.count} ${band.count === 1 ? 'bill' : 'bills'}`}
						accent={band.count > 0 ? band.accent : 'neutral'}
					/>
				{/each}
			</div>
		{/snippet}
	</QueryState>
</div>
