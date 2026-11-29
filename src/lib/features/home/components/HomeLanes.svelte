<script lang="ts">
	/**
	 * HomeLanes: a Home's board on the WidgetGrid (`home-layout.ts` `HomeBoard`). Every card stands at its natural
	 * height; a lane is a column of cards, so a short card never leaves a hole beside a tall one. On the 12 columns
	 * the world takes the top left half, lanes 0 and 1 run down beside it and lanes 2 and 3 under it (the world's
	 * row is as tall as the world; the second row takes what the side lanes need beyond it); with no world the four
	 * lanes stand side by side. Narrower, the world spans the grid and the lanes are its columns, in reading order.
	 */
	import type { Snippet } from 'svelte';
	import WidgetGrid from '#lib/components/data/WidgetGrid.svelte';
	import { cn } from '#lib/utils/cn.ts';
	import type { VisibleBoard, WidgetSlot } from '../home-layout.ts';

	let { board, card }: { board: VisibleBoard; card: Snippet<[WidgetSlot]> } = $props();

	// Where each lane stands on the 12 columns (static strings, so the CSS is generated): beside or under the world
	const WITH_WORLD = [
		'@min-[1100px]/widgets:[grid-area:1/7/3/10]',
		'@min-[1100px]/widgets:[grid-area:1/10/3/13]',
		'@min-[1100px]/widgets:[grid-area:2/1/3/4]',
		'@min-[1100px]/widgets:[grid-area:2/4/3/7]'
	];
	const WITHOUT_WORLD = [
		'@min-[1100px]/widgets:[grid-area:1/1/3/4]',
		'@min-[1100px]/widgets:[grid-area:1/4/3/7]',
		'@min-[1100px]/widgets:[grid-area:1/7/3/10]',
		'@min-[1100px]/widgets:[grid-area:1/10/3/13]'
	];
	const places = $derived(board.world ? WITH_WORLD : WITHOUT_WORLD);
	// a lane is 3 of 12 columns (all 6 of 6 would be too wide for a list: 3 of 6), the world 6
	const span = '[grid-column:span_min(var(--span),var(--cols,12))]';
</script>

<WidgetGrid class="gap-(--space-fit-sm) @min-[1100px]/widgets:grid-rows-[auto_1fr]">
	{#if board.world}
		<div
			data-lane="world"
			style="--span: 6"
			class={cn('flex min-w-0 flex-col', span, '@min-[1100px]/widgets:[grid-area:1/1/2/7]')}
		>
			{@render card(board.world)}
		</div>
	{/if}
	{#each board.lanes as lane, i (i)}
		{#if lane.length > 0}
			<div
				data-lane={i}
				style="--span: 3"
				class={cn('flex min-w-0 flex-col gap-(--space-fit-sm) self-start', span, places[i])}
			>
				{#each lane as slot (slot.key)}
					{@render card(slot)}
				{/each}
			</div>
		{/if}
	{/each}
</WidgetGrid>
