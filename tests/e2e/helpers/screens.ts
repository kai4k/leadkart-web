import { expect, type Page } from '@playwright/test';

/**
 * Screen-fit samples (owner rule, 2026-11-26): at any viewport from 1280 x 585 up, a page needs no document scroll.
 * "FHD and above fit with no document scroll; smaller screens may scroll."
 *
 * These are TEST SAMPLES of that promise, not design targets: the layout is one fluid layout and never knows which
 * screen it is on. The sizes are CSS viewports (the browser area after the taskbar and the browser's own bars), and
 * scaling only changes the CSS viewport, so no sample carries a device scale factor.
 *
 *   1280 x 585    FHD 14" laptop at 150%, the smallest the promise covers
 *   1536 x 730    FHD 15.6" laptop at 125%
 *   1920 x 945    FHD 24" monitor at 100%
 *   2048 x 1010   2K 27" monitor at 125%
 *   2560 x 1305   4K 27" monitor at 150%
 *
 * Reuse this list in every page's fit test, with `expectScreenFits` below.
 */
export const FIT_SCREENS = [
	{ name: '1280 x 585', width: 1280, height: 585 },
	{ name: '1536 x 730', width: 1536, height: 730 },
	{ name: '1920 x 945', width: 1920, height: 945 },
	{ name: '2048 x 1010', width: 2048, height: 1010 },
	{ name: '2560 x 1305', width: 2560, height: 1305 }
] as const;

/**
 * The screen fit promise on the page once it has settled: the one scroller does not scroll, and nothing scrolls
 * sideways. It is measured until it holds (the default expect timeout): a pane whose data or container query lands
 * a frame after the element the spec waited for overflows for that frame, and a single early sample failed on it
 * when the browser was busy (a parallel run). A page that settles overflowing still fails, with its overflow in px.
 */
export async function expectScreenFits(page: Page): Promise<void> {
	const overflow = () =>
		page.evaluate(() => {
			const s = document.querySelector('[data-shell="screen"]')!;
			return { block: s.scrollHeight - s.clientHeight, inline: s.scrollWidth - s.clientWidth };
		});
	await expect
		.poll(async () => (await overflow()).block, {
			message: 'screen scrollHeight over clientHeight'
		})
		.toBeLessThanOrEqual(0);
	await expect
		.poll(async () => (await overflow()).inline, { message: 'no sideways scroll' })
		.toBeLessThanOrEqual(0);
}
