/**
 * A row that scrolls sideways inside itself (`createOverflowScroll`: the dock, SectionNav, the tab bar), laid out by
 * hand: jsdom lays nothing out and reads no stylesheet. Call it in `beforeEach` (it spies on `getComputedStyle` and
 * stubs `matchMedia`) and restore with `vi.restoreAllMocks()` + `vi.unstubAllGlobals()` after each test.
 */
import { flushSync } from 'svelte';
import { vi } from 'vitest';

export type ScrollRowStyle = {
	overflowX: string;
	overflowY: string;
	direction: string;
	scrollPaddingInlineStart?: string;
};

export function fakeScrollRow(find: () => HTMLElement | null | undefined) {
	/** (null before the host renders: every getComputedStyle call asks) */
	const row = () => find()!;
	/** the row's computed style as the tokens give it: by default a row that scrolls sideways */
	const style: ScrollRowStyle = { overflowX: 'auto', overflowY: 'hidden', direction: 'ltr' };
	const motion = { reduced: false };
	const real = globalThis.getComputedStyle.bind(globalThis);
	vi.spyOn(globalThis, 'getComputedStyle').mockImplementation((el, pseudo) => {
		const cs = real(el, pseudo);
		if (el !== find()) return cs;
		return new Proxy(cs, {
			get: (t, k) => (k in style ? style[k as keyof ScrollRowStyle] : Reflect.get(t, k, t))
		});
	});
	vi.stubGlobal('matchMedia', (q: string) => ({
		matches: motion.reduced && q.includes('reduce'),
		media: q,
		addEventListener() {},
		removeEventListener() {}
	}));

	return {
		style,
		motion,
		/** the row's content width, visible width and scroll position; a scroll event tells the row */
		lay(content: number, visible: number, at = 0) {
			const el = row();
			Object.defineProperty(el, 'scrollWidth', { configurable: true, value: content });
			Object.defineProperty(el, 'clientWidth', { configurable: true, value: visible });
			el.scrollLeft = at;
			el.dispatchEvent(new Event('scroll'));
			flushSync();
		},
		wheel(init: WheelEventInit) {
			const e = new WheelEvent('wheel', { cancelable: true, ...init });
			row().dispatchEvent(e);
			return e;
		},
		spyScrollBy() {
			const scrollBy = vi.fn();
			row().scrollBy = scrollBy as unknown as HTMLElement['scrollBy'];
			return scrollBy;
		},
		/** a box at `left`, `width` wide (put the row at 0..visible) */
		placeAt(el: Element, left: number, width: number) {
			vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(
				DOMRect.fromRect({ x: left, y: 0, width, height: 40 })
			);
		}
	};
}

/** the `left` of each `scrollBy` call */
export const lefts = (scrollBy: ReturnType<typeof vi.fn>) =>
	scrollBy.mock.calls.map(([o]) => (o as ScrollToOptions).left);
