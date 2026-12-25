<script lang="ts">
	import { StatCard } from '#lib/components/ui/index.ts';
	import type { ReportView } from '../view-models';

	let { view }: { view: ReportView } = $props();

	const totals = $derived(view.totals.toSorted((a, b) => a.priority - b.priority));
</script>

<div class="grid grid-cols-2 gap-3 md:grid-cols-4">
	{#each totals as total (total.key)}
		<StatCard
			label={total.label}
			value={total.text}
			timeframe={view.periodLabel}
			comparison={total.was}
		/>
	{/each}
</div>
