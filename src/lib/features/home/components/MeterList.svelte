<script lang="ts">
	/**
	 * MeterList: rows of the spec's Meter, one line each as the reference's lists (a visible label, a fat value bar
	 * in a trough and the value): the
	 * ageing buckets, the best sellers, the team against target, the packing progress. The fill is the card's app
	 * colour; an ageing bucket that is at risk takes the status colour for its fill, still with its number beside it.
	 */
	import { Avatar, Progress } from '#lib/components/ui/index.ts';
	import { initials } from '#lib/utils/person-name.ts';
	import { handOver, useDrill } from '../home-drill-links.ts';
	import type { Meter } from '../home-meter-bar.ts';
	import type { Tone } from '../row-views.ts';

	let { items }: { items: readonly Meter[] } = $props();

	const drillOf = useDrill();

	/** The status colour for the fill: a token, scoped to the row through the one custom property the meter reads. */
	const FILL: Record<Tone, string | undefined> = {
		neutral: undefined,
		warning: 'var(--warning-indicator)',
		danger: 'var(--destructive-indicator)'
	};
</script>

{#snippet bar(m: Meter)}
	{#if m.person}<Avatar initials={initials(m.label)} size="sm" />{/if}
	<Progress
		variant="meter"
		layout="inline"
		label={m.label}
		valueLabel={m.valueLabel}
		value={m.value}
		max={m.max}
	/>
{/snippet}

<ul class="m-0 flex list-none flex-col gap-(--space-fit-xs) p-0">
	{#each items as m (m.id)}
		{@const link = drillOf(m.drill)}
		<li class="flex items-center gap-3" style:--app-accent={FILL[m.tone ?? 'neutral']}>
			{#if link}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- drillLink resolves the path -->
				<a
					href={link.href}
					onclick={handOver(link)}
					class="rounded-control hover:bg-muted focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 outline-none focus-visible:ring-2"
				>
					{@render bar(m)}
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				{@render bar(m)}
			{/if}
		</li>
	{/each}
</ul>
