<script lang="ts">
	/**
	 * One arrow of a row that scrolls inside itself (`createOverflowScroll`): a clay pebble at the host's `side` edge,
	 * shown only while that edge has more (the fade under it is the row's mask, `styles/theme/layouts.css`). Placed
	 * with logical insets by `[data-scroll-cue]`; the host is its containing block and may set `--scroll-cue-inset`.
	 *
	 * For a pointer: out of the tab order (the keyboard reaches every item, and a focused item comes into view), but
	 * named, and `aria-controls` the row. A press keeps focus where it was: the arrow hides at its edge, and focus on
	 * it would fall to the page.
	 */
	import { ChevronLeft, ChevronRight, Icon } from '#lib/icons/index.ts';
	import type { OverflowScroll } from './overflow-scroll.svelte.ts';

	let {
		scroll,
		side,
		controls,
		label
	}: {
		scroll: OverflowScroll;
		side: 'back' | 'forward';
		/** the scroller's id */
		controls: string;
		label: string;
	} = $props();
</script>

<button
	type="button"
	data-scroll-cue={side}
	class="material-clay-sm text-muted-foreground transition-transform outline-none hover:text-foreground active:scale-95 focus-visible:ring-2 focus-visible:ring-ring"
	tabindex="-1"
	aria-controls={controls}
	aria-label={label}
	hidden={!scroll[side]}
	onmousedown={(e) => e.preventDefault()}
	onclick={() => scroll.page(side === 'back' ? -1 : 1)}
>
	<Icon icon={side === 'back' ? ChevronLeft : ChevronRight} size="sm" class="rtl:-scale-x-100" />
</button>
