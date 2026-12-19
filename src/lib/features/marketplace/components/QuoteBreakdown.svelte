<script lang="ts">
	/**
	 * How the caller's price for one lead is made: base, volume discount, list price (struck while the pilot makes it
	 * free) and what they pay. Words and numbers only; Go computed every figure.
	 */
	import type { LeadDetailView } from '../view-models';

	let { rows }: { rows: LeadDetailView['breakdown'] } = $props();
</script>

<dl class="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1" data-testid="quote-breakdown">
	{#each rows as row (row.label)}
		<dt class="text-muted-foreground">{row.label}</dt>
		<dd
			class={row.strike
				? 'text-muted-foreground text-right line-through'
				: 'text-right font-medium'}
		>
			{row.text}
		</dd>
	{/each}
</dl>
