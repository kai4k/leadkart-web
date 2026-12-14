import type { Attachment } from 'svelte/attachments';

/**
 * A row that scrolls inside itself when its items outrun it, with the cue the owner chose for the dock (2026-12-04)
 * and the same everywhere: the dock's list, SectionNav's row and the phone tab bar. Every name stays whole; past an
 * edge with more, a fade and an arrow (`ScrollCue`) say so, and only there.
 *
 *   attach    on the scroller (`data-scroll-inside`), whose one child `data-scroll-track` holds the items
 *   back      the scroller's parent (the host, which places the arrows) carries `data-scroll-back={back ||
 *   forward   undefined}` and `data-scroll-forward` likewise: each edge with more, for the fade (`layouts.css`)
 *   page      one arrow's step: the span clear of both fades, so no item jumps from under one fade to the other
 *
 * What it does follows the scroller's own axis (its computed `overflow`), never a guess from its size: a row that
 * scrolls sideways gets the cue; a column (the side rail on a short screen) only keeps its items in view. A row
 * outside the page's scroller (the dock, the tab bar) may also turn a vertical wheel sideways (`sidewaysWheel`), until
 * the edge it points past, then it leaves the wheel alone; a row inside the page (SectionNav) leaves that wheel to the
 * page.
 *
 * It keeps in view, by moving only the scroller (never the page or the glass around it, which `scrollIntoView` may
 * also scroll; WebKit's ignores scroll padding too): the `current` item (`[aria-current="page"]`) when it changes and
 * when the row becomes scrollable (a window that narrows), and an item focused by keyboard. Not one a pointer
 * presses: it would move away under the press and the click would be lost. Smooth, unless reduced motion is asked.
 */
export type OverflowScroll = {
	/** items lie past the start edge (a sideways row only) */
	readonly back: boolean;
	/** items lie past the end edge (a sideways row only) */
	readonly forward: boolean;
	/**
	 * the arrow that was pressed, while the row it moved is moving or stopped less than one hold ago, else null: that
	 * arrow, if it hides now, keeps its hit area for that hold (`ScrollCue`), so a quick second press lands on it
	 */
	readonly held: 'back' | 'forward' | null;
	readonly attach: Attachment<HTMLElement>;
	/** scroll one step: -1 towards the start, 1 towards the end; held for `hold` ms after the row stops */
	page(direction: -1 | 1, hold?: number): void;
};

export type OverflowScrollOptions = {
	/** what is current (read in an effect): when it changes, its item is brought into view */
	current?: () => unknown;
	/**
	 * a vertical wheel over the row scrolls it sideways (a diagonal swipe keeps its sideways part): only for a row
	 * outside the page's scroller, where that wheel has nothing else to move (inside the page it is the page's; a
	 * sideways gesture always scrolls the row)
	 */
	sidewaysWheel?: boolean;
};

/** a wheel line in px (the `deltaMode` Firefox reports for a notched wheel) */
const LINE_PX = 16;
/** sub-pixel slack: a scroller this close to an edge is at it */
const EDGE_PX = 1;

const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll';
const behavior = (motion: 'follow' | 'at once'): ScrollBehavior =>
	motion === 'follow' && !matchMedia('(prefers-reduced-motion: reduce)').matches
		? 'smooth'
		: 'instant';

export function createOverflowScroll(options: OverflowScrollOptions = {}): OverflowScroll {
	let back = $state(false);
	let forward = $state(false);
	let scrollable = $state(false);
	let held = $state<'back' | 'forward' | null>(null);
	let list: HTMLElement | null = null;
	/** 'x' a sideways row, 'y' a column, null neither */
	let axis: 'x' | 'y' | null = null;

	function measure(): void {
		if (!list) return;
		const cs = getComputedStyle(list);
		axis = scrolls(cs.overflowX) ? 'x' : scrolls(cs.overflowY) ? 'y' : null;
		const room =
			axis === 'x'
				? list.scrollWidth - list.clientWidth
				: axis === 'y'
					? list.scrollHeight - list.clientHeight
					: 0;
		// a row that fits is never left scrolled: rounding can leave it a pixel of range, which a browser's own focus
		// scroll (WebKit, on a click) takes, and the dock would no longer keep one shape
		if (axis === 'x' && room <= EDGE_PX && list.scrollLeft !== 0) list.scrollLeft = 0;
		// (writes only: the attachment that measures first must not depend on what it writes)
		const can = room > EDGE_PX;
		const at = Math.abs(list.scrollLeft);
		scrollable = can;
		back = axis === 'x' && can && at > EDGE_PX;
		forward = axis === 'x' && can && at < room - EDGE_PX;
	}

	/** 1 when the inline axis runs left to right, -1 right to left (where scrollLeft runs negative) */
	const sign = (el: HTMLElement) => (getComputedStyle(el).direction === 'rtl' ? -1 : 1);
	/** the fade's width at each end: the scroll padding the CSS gives the row */
	const fade = (el: HTMLElement) => parseFloat(getComputedStyle(el).scrollPaddingInlineStart) || 0;

	/**
	 * where a smooth reveal is taking the row (its scroll offset on its axis) until it gets there or stops, else null: a
	 * reveal is judged there, not where the row is now, or one that lands before the last has moved (End then Home)
	 * would find its item still in view and let the row run on past it
	 */
	let aim: number | null = null;
	/** how far the row was from its aim at the last scroll event: growing means it is going elsewhere */
	let aimGap = 0;
	const offset = (el: HTMLElement) => (axis === 'x' ? el.scrollLeft : el.scrollTop);

	function reveal(item: Element, motion: 'follow' | 'at once'): void {
		if (!list || !axis) return;
		// rectangles, scroll offsets and scrollBy are all physical, so this holds right to left too
		const box = list.getBoundingClientRect();
		const r = item.getBoundingClientRect();
		const now = offset(list);
		const ahead = (aim ?? now) - now;
		const by = (start: number, end: number, from: number, to: number) =>
			start < from ? start - from : end > to ? end - to : 0;
		const pad = axis === 'x' ? fade(list) : 0;
		const move =
			axis === 'x'
				? by(r.left - ahead, r.right - ahead, box.left + pad, box.right - pad)
				: by(r.top - ahead, r.bottom - ahead, box.top, box.bottom);
		// (where the row is heading keeps the item in view: let it get there)
		if (move === 0) return;
		const room =
			axis === 'x' ? list.scrollWidth - list.clientWidth : list.scrollHeight - list.clientHeight;
		const least = axis === 'x' && sign(list) < 0 ? -room : 0;
		// (past an end, the browser stops the row at its own edge: its range may run a fraction past the whole pixels
		// scrollWidth gives, Firefox's does; the aim, where the row is judged, stops at the range they give)
		const to = now + ahead + move;
		const how = behavior(motion);
		aim = how === 'smooth' ? Math.min(Math.max(to, least), least + room) : null;
		aimGap = aim === null ? 0 : Math.abs(aim - now);
		// from where the row is now: a smooth scroll under way is replaced, in every engine
		list.scrollBy(
			axis === 'x' ? { left: to - now, behavior: how } : { top: to - now, behavior: how }
		);
	}

	/** the hold an arrow's press asked for (ms), 0 when none; read where `held` is written, so it is not state */
	let holdFor = 0;
	let release: ReturnType<typeof setTimeout> | undefined;
	/** the pressed arrow held from now until one hold after the last move */
	function keep(side: 'back' | 'forward'): void {
		held = side;
		clearTimeout(release);
		release = setTimeout(() => {
			held = null;
			holdFor = 0;
		}, holdFor);
	}
	function onScroll(): void {
		if (holdFor && held) keep(held);
		if (list && aim !== null) {
			// arrived, or going away from it (the person scrolled): scrollend says so too, but Safari up to 18 has none
			const gap = Math.abs(offset(list) - aim);
			if (gap <= EDGE_PX || gap > aimGap + EDGE_PX) aim = null;
			else aimGap = gap;
		}
		measure();
	}
	/** the row stopped, where the reveal aimed or elsewhere (a wheel took over) */
	function onScrollEnd(): void {
		aim = null;
	}
	/** the person takes the row (a touch, a press on a scrollbar): the reveal under way is theirs now */
	function onTake(): void {
		aim = null;
	}

	function onWheel(e: WheelEvent): void {
		// a sideways gesture scrolls the row by itself; ctrl + wheel zooms the page
		if (!list || axis !== 'x' || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
		const pagePx = list.clientWidth;
		const px = (delta: number) =>
			e.deltaMode === WheelEvent.DOM_DELTA_LINE
				? delta * LINE_PX
				: e.deltaMode === WheelEvent.DOM_DELTA_PAGE
					? delta * pagePx
					: delta;
		const s = sign(list);
		// physical px: the vertical part turned towards the end, the sideways part as it is (deltaX is physical)
		const by = px(e.deltaY) * s + px(e.deltaX);
		if (by === 0) return;
		// where the row is now, not where its last scroll event left it (two wheel events may come in one frame): at
		// the edge the wheel points past, or in a row that fits, it is left alone
		const room = list.scrollWidth - list.clientWidth;
		const at = Math.abs(list.scrollLeft);
		if (room <= EDGE_PX || (by * s > 0 ? at >= room - EDGE_PX : at <= EDGE_PX)) return;
		e.preventDefault();
		aim = null;
		list.scrollLeft += by;
	}

	function onFocusIn(e: FocusEvent): void {
		const item = e.target as HTMLElement;
		// after the browser's own focus scroll (a Tab in), which would cancel a smooth one started now; a keyboard
		// focus only (a pointer press focuses too, in Chromium and Firefox)
		requestAnimationFrame(() => {
			if (document.activeElement === item && item.matches(':focus-visible')) reveal(item, 'follow');
		});
	}

	if (options.current) {
		const current = options.current;
		/** the first reveal is at once (nothing to follow yet), a change of current follows */
		let shown = false;
		$effect(() => {
			current();
			if (!scrollable) {
				shown = false;
				return;
			}
			const item = list?.querySelector('[aria-current="page"]');
			if (item) reveal(item, shown ? 'follow' : 'at once');
			shown = true;
		});
	}

	const attach: Attachment<HTMLElement> = (el) => {
		list = el;
		el.addEventListener('scroll', onScroll, { passive: true });
		el.addEventListener('scrollend', onScrollEnd);
		el.addEventListener('pointerdown', onTake, { passive: true });
		el.addEventListener('touchstart', onTake, { passive: true });
		// not passive: a vertical wheel turned sideways is not the page's too
		if (options.sidewaysWheel) el.addEventListener('wheel', onWheel, { passive: false });
		el.addEventListener('focusin', onFocusIn);
		// the row's own box and its track (items added, a name or a count that grows): one observer, two boxes
		const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
		resize?.observe(el);
		const track = el.querySelector(':scope > [data-scroll-track]');
		if (track) resize?.observe(track);
		measure();
		return () => {
			el.removeEventListener('scroll', onScroll);
			el.removeEventListener('scrollend', onScrollEnd);
			el.removeEventListener('pointerdown', onTake);
			el.removeEventListener('touchstart', onTake);
			el.removeEventListener('wheel', onWheel);
			el.removeEventListener('focusin', onFocusIn);
			resize?.disconnect();
			clearTimeout(release);
			holdFor = 0;
			aim = null;
			list = null;
			back = forward = scrollable = false;
			held = null;
		};
	};

	return {
		get back() {
			return back;
		},
		get forward() {
			return forward;
		},
		get held() {
			return held;
		},
		attach,
		page(direction, hold = 0) {
			if (!list) return;
			// the hold is armed by a press that moves the row, and only the press that hid the arrow: one that moves
			// nothing (a second press at the edge) leaves the running hold to run out
			const room = list.scrollWidth - list.clientWidth;
			const at = Math.abs(list.scrollLeft);
			const moves = direction * sign(list) > 0 ? at < room - EDGE_PX : at > EDGE_PX;
			if (hold > 0 && moves) {
				holdFor = hold;
				keep(direction < 0 ? 'back' : 'forward');
			}
			// (the step replaces a reveal under way: the row goes where the step takes it)
			aim = null;
			list.scrollBy({
				left: direction * sign(list) * Math.max(list.clientWidth - 2 * fade(list), EDGE_PX),
				behavior: behavior('follow')
			});
		}
	};
}
