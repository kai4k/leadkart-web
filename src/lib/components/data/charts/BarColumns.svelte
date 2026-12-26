<script lang="ts">
	/**
	 * BarColumns: a series as columns, each with its value over it and its name under it, so it reads as words.
	 * `compact` is the bare drawing (a row's spark, a long daily series): hidden from assistive tech, so the caller
	 * says the numbers beside it.
	 */
	import { cn } from '#lib/utils/cn.ts';
	import { barHeights } from './bar-heights.ts';

	type Column = { key: string; value: number; label?: string; text?: string };
	let {
		items,
		compact = false,
		class: className
	}: { items: readonly Column[]; compact?: boolean; class?: string } = $props();

	const heights = $derived(barHeights(items.map((i) => i.value)));
</script>

<ul
	class={cn(
		'm-0 grid list-none auto-cols-fr grid-flow-col items-end p-0',
		compact ? 'h-8 gap-px' : 'h-32 gap-2',
		className
	)}
	aria-hidden={compact ? 'true' : undefined}
>
	{#each items as item, i (item.key)}
		<li class="flex h-full min-w-0 flex-col items-center justify-end gap-1">
			{#if !compact}
				<span class="text-muted-foreground text-meta tabular-nums">{item.text}</span>
			{/if}
			<span
				class="bg-primary-indicator rounded-t-control w-full max-w-8"
				style:height="{Math.max(heights[i] ?? 0, item.value > 0 ? 0.06 : 0) * 100}%"
				aria-hidden="true"
			></span>
			{#if !compact}
				<span
					class="text-muted-foreground text-meta border-border w-full border-t pt-1 text-center"
				>
					{item.label}
				</span>
			{/if}
		</li>
	{/each}
</ul>
