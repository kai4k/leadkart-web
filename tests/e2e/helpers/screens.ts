import { expect, type Locator, type Page } from '@playwright/test';
import { LAYOUT_UNIT } from './shell';

/**
 * Screen-fit samples (owner rule, 2026-12-10, replacing the 1280 x 585 floor of 2026-11-26): "we will target the
 * lowest resolution on Desktop which is 1280 * 768, rest for screens below we can go with mobile screen or tablet
 * view and make it responsive". At any viewport from 1280 x 768 up a page needs no document scroll; below it (shorter
 * than 768 or narrower than 1280) it is the tablet or phone view: the page may scroll, but nothing scrolls sideways,
 * nothing is clipped and every control is reachable.
 *
 * These are TEST SAMPLES of that promise, not design targets: the layout is one fluid layout and never knows which
 * screen it is on. The sizes are CSS viewports (the browser area after the taskbar and the browser's own bars), and
 * scaling only changes the CSS viewport, so no sample carries a device scale factor.
 *
 *   1280 x 768    the floor: the smallest desktop the promise covers
 *   1920 x 945    FHD 24" monitor at 100%
 *   2048 x 1010   2K 27" monitor at 125%
 *   2560 x 1305   4K 27" monitor at 150%
 *
 * Reuse this list in every page's fit test, with `expectScreenFits` below, naming the content the page must show.
 */
export const FIT_SCREENS = [
	{ name: '1280 x 768', width: 1280, height: 768 },
	{ name: '1920 x 945', width: 1920, height: 945 },
	{ name: '2048 x 1010', width: 2048, height: 1010 },
	{ name: '2560 x 1305', width: 2560, height: 1305 }
] as const;

/**
 * Below the floor (the `short` screen, src/app.css): the page may scroll, so these are checked with
 * `expectScreenReachable` instead. Every fit test runs them too.
 *
 *   1280 x 585    FHD 14" laptop at 150%
 *   1536 x 730    FHD 15.6" laptop at 125%
 */
export const SHORT_SCREENS = [
	{ name: '1280 x 585', width: 1280, height: 585 },
	{ name: '1536 x 730', width: 1536, height: 730 }
] as const;

/**
 * Every sample a fit test runs, with the check that holds there and its words for a test title: from the floor up the
 * screen does not scroll (`expectScreenFits`); below it the screen may scroll and every control stays reachable
 * (`expectScreenReachable`).
 */
export const SCREEN_SAMPLES = [
	...FIT_SCREENS.map((screen) => ({
		...screen,
		promise: 'the screen does not scroll',
		expectScreen: expectScreenFits
	})),
	...SHORT_SCREENS.map((screen) => ({
		...screen,
		promise: 'below the floor the screen scrolls and every control is reachable',
		expectScreen: expectScreenReachable
	}))
];

type Overflow = { block: number; inline: number; height: number; elements: number };

const readScreen = (page: Page) =>
	page.evaluate((): Overflow => {
		const s = document.querySelector('[data-shell="screen"]')!;
		return {
			block: s.scrollHeight - s.clientHeight,
			inline: s.scrollWidth - s.clientWidth,
			height: s.scrollHeight,
			elements: s.querySelectorAll('*').length
		};
	});

/**
 * Waits until the page has SETTLED and returns one fresh sample of the screen.
 *
 * A page is shortest while it loads (a skeleton, an empty list), so a check that passes on the first sample that fits
 * would pass on the earliest frame, before the content that makes it tall has landed. So: `content` is what the
 * page must show (a detail, a list row: the caller names it, the helper waits for it), the network is idle, and the
 * screen's height and element count stay unchanged across two samples taken 200 ms apart.
 */
async function settledScreen(page: Page, content: Locator): Promise<Overflow> {
	await expect(content.first(), 'the content the page must show').toBeAttached();
	await page.waitForLoadState('networkidle');
	let last = await readScreen(page);
	await expect
		.poll(
			async () => {
				await page.waitForTimeout(200);
				const now = await readScreen(page);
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
	return readScreen(page);
}

/**
 * The screen fit promise on the page once it has SETTLED: the one scroller does not scroll, and nothing scrolls
 * sideways. The named content is visible, and the sample is asserted with the overflow in px when it fails.
 */
export async function expectScreenFits(page: Page, content: Locator): Promise<void> {
	await expect(content.first(), 'the content the page must show').toBeVisible();
	const fit = await settledScreen(page, content);
	expect(fit.block, 'screen scrollHeight over clientHeight').toBeLessThanOrEqual(0);
	expect(fit.inline, 'no sideways scroll').toBeLessThanOrEqual(0);
}

/** What a person can reach on the page: a control (or a scroll region) that is shown. */
const CONTROLS =
	'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Below the floor, once the page has SETTLED: the page may scroll, but nothing scrolls sideways, the named content is
 * visible once scrolled into view, and the page's last control is reachable by scrolling (it comes fully inside the
 * screen's clip, so no inner box hides it; one taller than the box that scrolls it fills that box).
 */
export async function expectScreenReachable(page: Page, content: Locator): Promise<void> {
	const settled = await settledScreen(page, content);
	expect(settled.inline, 'no sideways scroll').toBeLessThanOrEqual(0);

	await content.first().scrollIntoViewIfNeeded();
	await expect(content.first(), 'the content the page must show, scrolled into view').toBeVisible();
	await expect(content.first()).toBeInViewport();

	const last = page
		.locator('[data-shell="screen"]')
		.locator(CONTROLS)
		.filter({ visible: true })
		.last();
	await last.scrollIntoViewIfNeeded();
	// what of it is in sight through every box that scrolls it, the screen last: all of it, or, for a control taller
	// than such a box (a tab panel in a sticky record pane), as much as that box shows
	const sight = await last.evaluate((el) => {
		const box = el.getBoundingClientRect();
		let [top, bottom, end, room] = [box.top, box.bottom, box.right, Infinity];
		for (let p = el.parentElement; p; p = p.parentElement) {
			if (!/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowY)) continue;
			const clip = p.getBoundingClientRect();
			[top, bottom, end] = [
				Math.max(top, clip.top),
				Math.min(bottom, clip.bottom),
				Math.min(end, clip.right)
			];
			room = Math.min(room, p.clientHeight);
			if (p.getAttribute('data-shell') === 'screen') break;
		}
		return { shown: bottom - top, whole: Math.min(box.height, room), cut: box.right - end };
	});
	expect(
		sight.shown,
		'the last control is in sight, whole or filling the box that scrolls it'
	).toBeGreaterThanOrEqual(sight.whole - LAYOUT_UNIT);
	expect(sight.cut, 'the last control is not past the inline end').toBeLessThanOrEqual(LAYOUT_UNIT);
}

/** `target` lies fully inside the screen's clip (what of the one scroller is in sight), to a layout unit. */
async function expectInsideScreen(page: Page, target: Locator, what: string): Promise<void> {
	const [clip, box] = await Promise.all([
		page.locator('[data-shell="screen"]').boundingBox(),
		target.boundingBox()
	]);
	expect(clip, 'the screen is laid out').not.toBeNull();
	expect(box, `${what} is laid out`).not.toBeNull();
	expect(box!.y, `${what} starts inside the screen`).toBeGreaterThanOrEqual(clip!.y - LAYOUT_UNIT);
	expect(box!.y + box!.height, `${what} ends inside the screen`).toBeLessThanOrEqual(
		clip!.y + clip!.height + LAYOUT_UNIT
	);
	expect(box!.x + box!.width, `${what} is not past the inline end`).toBeLessThanOrEqual(
		clip!.x + clip!.width + LAYOUT_UNIT
	);
}

/**
 * Below the floor a list beside an open record scrolls as one screen, and the record's pane stays where it is
 * (sticky in the screen): scrolls the screen to the end of the list, then the list's last control, the record's
 * heading and its reserved footer (`ActionFooter`) are all in sight. `detail` is the record the page must show.
 */
export async function expectOpenRecordStays(page: Page, detail: Locator): Promise<void> {
	await settledScreen(page, detail);
	const scrolled = await page.locator('[data-shell="screen"]').evaluate((s) => {
		s.scrollTo({ top: s.scrollHeight, behavior: 'instant' });
		return s.scrollTop;
	});
	expect(scrolled, 'the list makes the screen scroll').toBeGreaterThan(0);
	const list = page.locator('[data-region="list"]');
	await expectInsideScreen(
		page,
		list.locator(CONTROLS).filter({ visible: true }).last(),
		"the list's end"
	);
	const pane = page.locator('[data-region="detail"]');
	await expectInsideScreen(
		page,
		pane.getByRole('heading', { level: 2 }).first(),
		"the record's heading"
	);
	await expectInsideScreen(page, pane.locator('[data-part="footer"]'), "the record's footer");
}
