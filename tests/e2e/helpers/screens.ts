import { expect, type Locator, type Page } from '@playwright/test';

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
 * Reuse this list in every page's fit test, with `expectScreenFits` below, naming the content the page must show.
 */
export const FIT_SCREENS = [
	{ name: '1280 x 585', width: 1280, height: 585 },
	{ name: '1536 x 730', width: 1536, height: 730 },
	{ name: '1920 x 945', width: 1920, height: 945 },
	{ name: '2048 x 1010', width: 2048, height: 1010 },
	{ name: '2560 x 1305', width: 2560, height: 1305 }
] as const;

/**
 * The screen fit promise on the page once it has SETTLED: the one scroller does not scroll, and nothing scrolls
 * sideways.
 *
 * A page is shortest while it loads (a skeleton, an empty list), so a check that passes on the first sample that fits
 * would pass on the earliest frame, before the content that makes it tall has landed. So: `content` is what the
 * page must show (a detail, a list row: the caller names it, the helper waits for it), the network is idle, and the
 * screen's height and element count stay unchanged across two samples taken 200 ms apart. Then ONE fresh sample is
 * asserted, with the overflow in px when it fails.
 */
export async function expectScreenFits(page: Page, content: Locator): Promise<void> {
	await expect(content.first(), 'the content the page must show').toBeVisible();
	await page.waitForLoadState('networkidle');
	const sample = () =>
		page.evaluate(() => {
			const s = document.querySelector('[data-shell="screen"]')!;
			return {
				block: s.scrollHeight - s.clientHeight,
				inline: s.scrollWidth - s.clientWidth,
				height: s.scrollHeight,
				elements: s.querySelectorAll('*').length
			};
		});
	let last = await sample();
	await expect
		.poll(
			async () => {
				await page.waitForTimeout(200);
				const now = await sample();
				const same = now.height === last.height && now.elements === last.elements;
				last = now;
				return same;
			},
			{
				message: 'the page settles (height and element count unchanged for 200 ms)',
				timeout: 15_000
			}
		)
		.toBe(true);
	const fit = await sample();
	expect(fit.block, 'screen scrollHeight over clientHeight').toBeLessThanOrEqual(0);
	expect(fit.inline, 'no sideways scroll').toBeLessThanOrEqual(0);
}
