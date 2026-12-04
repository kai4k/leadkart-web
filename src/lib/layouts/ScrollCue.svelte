<script lang="ts">
	/**
	 * One arrow of a row that scrolls inside itself (`createOverflowScroll`): a clay pebble at the host's `side` edge,
	 * shown only while that edge has more (the fade under it is the row's mask, `styles/theme/layouts.css`). Placed
	 * with logical insets by `[data-scroll-cue]`; the host is its containing block and may set `--scroll-cue-inset`.
	 *
	 * For a pointer: out of the tab order (the keyboard reaches every item, and a focused item comes into view), but
	 * named, and `aria-controls` the row. A press keeps focus where it was: the arrow hides at its edge, and focus on
	 * it would fall to the page. Hidden (`data-hidden`, never the `hidden` attribute, which hides at once), it fades.
	 * Hidden by its own press (`data-held`: the row it moved is moving, or stopped less than `--scroll-cue-hold` ago),
	 * it keeps its hit area for that hold, so a quick second press at the edge lands on it and moves nothing, never on
	 * the item under it; hidden any other way (a wheel, a reveal) it lets a press through at once.
	 */
	import { ChevronLeft, ChevronRight, Icon } from '#lib/icons/index.ts';
	import type { OverflowScroll } from './overflow-scroll.svelte.ts';

	/** the hold the CSS gives a pressed arrow, in ms (the token is the one source: `layouts.css`) */
	function holdOf(el: Element): number {
		const value = getComputedStyle(el).getPropertyValue('--scroll-cue-hold').trim();
		const n = parseFloat(value);
		if (!Number.isFinite(n)) return 0;
		return value.endsWith('ms') ? n : n * 1000;
	}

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
	class="material-clay-sm text-muted-foreground outline-none hover:text-foreground active:scale-95 focus-visible:ring-2 focus-visible:ring-ring"
	tabindex="-1"
	aria-controls={controls}
	aria-label={label}
	data-hidden={scroll[side] ? undefined : ''}
	data-held={scroll.held === side ? '' : undefined}
	onmousedown={(e) => e.preventDefault()}
	onclick={(e) => scroll.page(side === 'back' ? -1 : 1, holdOf(e.currentTarget))}
>
	<Icon icon={side === 'back' ? ChevronLeft : ChevronRight} size="sm" class="rtl:-scale-x-100" />
</button>
