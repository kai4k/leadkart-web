import type { Attachment } from 'svelte/attachments';

/**
 * The bottom dock's sideways scroll (owner, 2026-12-04): when the apps outrun the bar, the names stay whole and the
 * list scrolls inside the glass. `back` and `forward` say there are apps past the start or the end edge: the dock
 * shows a fade and an arrow there, and only there. A vertical mouse wheel scrolls the list sideways (a sideways
 * gesture scrolls it by itself). The side rail's list scrolls up and down on its own and never shows either cue.
 *
 * Put `attach` on the scrolling list. `page` moves it by most of its width; `reveal` brings an app into view (a
 * focus by keyboard). Smooth, unless the person asks for reduced motion.
 */
export type DockScroll = {
	/** apps lie past the start edge */
	readonly back: boolean;
	/** apps lie past the end edge */
	readonly forward: boolean;
	readonly attach: Attachment<HTMLElement>;
	/** scroll by most of the visible width: -1 towards the start, 1 towards the end */
	page(direction: -1 | 1): void;
	/** bring an item of the list wholly into view (`at once` when the dock opens: nothing to follow yet) */
	reveal(item: HTMLElement, motion?: 'follow' | 'at once'): void;
};

/** what a page scroll keeps in view of where it was */
const PAGE_SHARE = 0.8;
/** a wheel line in px (the `deltaMode` Firefox reports for a notched wheel) */
const LINE_PX = 16;
/** sub-pixel slack: a list this close to an edge is at it */
const EDGE_PX = 1;

function smoothUnlessReduced(): ScrollBehavior {
	const reduce =
		typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
	return reduce ? 'auto' : 'smooth';
}

export function createDockScroll(): DockScroll {
	let back = $state(false);
	let forward = $state(false);
	let list: HTMLElement | null = null;

	/** 1 when the inline axis runs left to right, -1 in a right-to-left page (where scrollLeft runs negative) */
	const sign = (el: HTMLElement) => (getComputedStyle(el).direction === 'rtl' ? -1 : 1);

	function measure(): void {
		if (!list) return;
		const room = list.scrollWidth - list.clientWidth;
		// a list that fits is never left scrolled: rounding can leave it a pixel of scroll range, which a browser's own
		// focus scroll (WebKit, on a click) takes, and the dock would no longer keep one shape
		if (room <= EDGE_PX && list.scrollLeft !== 0) list.scrollLeft = 0;
		const at = Math.abs(list.scrollLeft);
		back = room > EDGE_PX && at > EDGE_PX;
		forward = room > EDGE_PX && at < room - EDGE_PX;
	}

	function onWheel(e: WheelEvent): void {
		const el = e.currentTarget as HTMLElement;
		// a sideways gesture scrolls the list by itself; ctrl + wheel zooms the page
		if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
		if (el.scrollWidth - el.clientWidth <= EDGE_PX) return;
		const px =
			e.deltaMode === WheelEvent.DOM_DELTA_LINE
				? e.deltaY * LINE_PX
				: e.deltaMode === WheelEvent.DOM_DELTA_PAGE
					? e.deltaY * el.clientWidth
					: e.deltaY;
		e.preventDefault();
		el.scrollLeft += px * sign(el);
	}

	const attach: Attachment<HTMLElement> = (el) => {
		list = el;
		el.addEventListener('scroll', measure, { passive: true });
		// not passive: a vertical wheel is turned sideways, so the page must not take it too
		el.addEventListener('wheel', onWheel, { passive: false });
		measure();
		const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
		// the list's own box, and each app (a name that grows when its font arrives widens the list's content)
		const watch = () => {
			if (!resize) return;
			resize.disconnect();
			resize.observe(el);
			for (const child of el.children) resize.observe(child);
			measure();
		};
		const children = typeof MutationObserver === 'undefined' ? null : new MutationObserver(watch);
		children?.observe(el, { childList: true });
		watch();
		return () => {
			el.removeEventListener('scroll', measure);
			el.removeEventListener('wheel', onWheel);
			resize?.disconnect();
			children?.disconnect();
			list = null;
		};
	};

	return {
		get back() {
			return back;
		},
		get forward() {
			return forward;
		},
		attach,
		page(direction) {
			if (!list) return;
			list.scrollBy({
				left: direction * sign(list) * list.clientWidth * PAGE_SHARE,
				behavior: smoothUnlessReduced()
			});
		},
		reveal(item, motion = 'follow') {
			// only the list moves (never the glass or the page, which scrollIntoView may also scroll), by hand: not every
			// browser's scrollIntoView keeps clear of the fade and its arrow (the list's scroll padding). Rectangles and
			// scrollBy are both physical, so this holds right to left too.
			if (!list) return;
			const behavior: ScrollBehavior = motion === 'at once' ? 'auto' : smoothUnlessReduced();
			const box = list.getBoundingClientRect();
			const r = item.getBoundingClientRect();
			const by = (start: number, end: number, from: number, to: number, pad: number) =>
				start < from + pad ? start - (from + pad) : end > to - pad ? end - (to - pad) : 0;
			if (list.scrollWidth - list.clientWidth > EDGE_PX) {
				const pad = parseFloat(getComputedStyle(list).scrollPaddingInlineStart) || 0;
				const left = by(r.left, r.right, box.left, box.right, pad);
				if (left !== 0) list.scrollBy({ left, behavior });
			} else if (list.scrollHeight - list.clientHeight > EDGE_PX) {
				// the side rail's list, on a short screen
				const top = by(r.top, r.bottom, box.top, box.bottom, 0);
				if (top !== 0) list.scrollBy({ top, behavior });
			}
		}
	};
}
