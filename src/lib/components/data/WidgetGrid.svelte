<script lang="ts">
	/**
	 * WidgetGrid: the grid of widget cards on Home, Reports and the Settings overview (spec 7.2). It is a size
	 * container named `widgets` and its columns follow ITS width, not the viewport's: 12 from 1100 px, 6 from
	 * 760 px, 1 below. A card sets how many it takes with `span` (`Card.Root`, 1 to 12); the span is clamped to
	 * the columns that exist, so a span of 8 is 8 of 12, then all 6 of 6, then the one column.
	 */
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils/cn.ts';

	let { children, class: className }: { children?: Snippet; class?: string } = $props();
</script>

<div data-slot="widget-grid" class="@container/widgets">
	<div
		class={cn(
			'grid grid-cols-[repeat(var(--cols),minmax(0,1fr))] gap-4 [--cols:1] @min-[760px]/widgets:[--cols:6] @min-[1100px]/widgets:[--cols:12]',
			className
		)}
	>
		{@render children?.()}
	</div>
</div>
