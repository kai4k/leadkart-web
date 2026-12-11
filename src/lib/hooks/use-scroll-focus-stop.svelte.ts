import type { Attachment } from 'svelte/attachments';

/**
 * A scrolling region must be reachable by keyboard (WCAG 2.1.1, axe `scrollable-region-focusable`). A region that
 * holds a control is reached through it; one that holds only text or numbers is not. So the region is a tab stop of
 * its own while, and only while, it actually scrolls: a region that fits adds no tab stop.
 *
 * Put `attach` on the scrolling element and read `needed` for its `tabindex` (and its `role` and name, when it is
 * not already a landmark). Used by the shell's screen, the alert dialog's body and `ui/table`'s container.
 */
export type ScrollFocusStopOptions = {
	/** also watch the region's children: content that grows without the region itself resizing */
	watchChildren?: boolean;
	/** no stop while the region already holds something to Tab to */
	unlessFocusable?: boolean;
};

export type ScrollFocusStop = {
	/** true while the region scrolls (and, with `unlessFocusable`, holds nothing to Tab to) */
	readonly needed: boolean;
	/** the attachment for the scrolling element */
	readonly attach: Attachment<HTMLElement>;
};

// a disabled control, or a form's hidden field, is not a Tab stop: a read-only form reaches nothing through its fields
const FOCUSABLE =
	'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function createScrollFocusStop(options: ScrollFocusStopOptions = {}): ScrollFocusStop {
	let needed = $state(false);

	const attach: Attachment<HTMLElement> = (el) => {
		const measure = () => {
			const scrolls = el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth;
			needed = scrolls && !(options.unlessFocusable && el.querySelector(FOCUSABLE));
		};
		measure();
		if (typeof ResizeObserver === 'undefined') return;
		const resize = new ResizeObserver(measure);
		const watch = () => {
			resize.disconnect();
			resize.observe(el);
			if (options.watchChildren) for (const child of el.children) resize.observe(child);
			measure();
		};
		const children = options.watchChildren ? new MutationObserver(watch) : null;
		children?.observe(el, { childList: true });
		watch();
		return () => {
			resize.disconnect();
			children?.disconnect();
		};
	};

	return {
		get needed() {
			return needed;
		},
		attach
	};
}
