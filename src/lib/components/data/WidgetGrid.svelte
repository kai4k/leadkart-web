<script lang="ts">
	/**
	 * WidgetGrid: the grid of widget cards on Home, Reports and the Settings overview (spec 7.2). It is a size
	 * container named `widgets` and its columns follow ITS width, not the viewport's: 12 from 1100 px, 6 from
	 * 760 px, 1 below. A card sets how many it takes with `span` (`Card.Root`, 1 to 12); the span is clamped to
	 * the columns that exist, so a span of 8 is 8 of 12, then all 6 of 6, then the one column. On 12 columns a card
	 * may also take `rows` rows.
	 *
	 * `fill` (a board that is the whole page, Home): the grid grows into the room its column hands it. On 12 columns
	 * it takes exactly that room, its basis 0 so no card can push it, and each row is as tall as its cards until the
	 * room runs short; then the rows share what is left equally, a row that needs less keeping only what it needs
	 * (`minmax(0, max-content)`; its gaps follow the block size, `--space-fit-sm`). The page fits the screen and a
	 * card whose content is taller than its row scrolls inside itself. Narrower, the cards stack one under the
	 * other at their own height and the grid grows past the room, so the screen scrolls (Screen fit: below the
	 * promise scrolling is fine). The room comes from the page's column (`data-screen-fill`, theme/layouts.css).
	 */
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils/cn.ts';

	let {
		children,
		fill = false,
		class: className
	}: { children?: Snippet; fill?: boolean; class?: string } = $props();
</script>

<div
	data-slot="widget-grid"
	data-fill={fill ? '' : undefined}
	class={cn('@container/widgets', fill && 'flex flex-[1_0_auto] flex-col')}
>
	<div
		class={cn(
			'grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-4 [--cols:1] @min-[760px]/widgets:[--cols:6] @min-[1100px]/widgets:[--cols:12]',
			fill &&
				'gap-(--space-fit-sm) @min-[1100px]/widgets:min-h-0 @min-[1100px]/widgets:flex-[1_1_0px] @min-[1100px]/widgets:auto-rows-[minmax(0,max-content)]',
			className
		)}
	>
		{@render children?.()}
	</div>
</div>
