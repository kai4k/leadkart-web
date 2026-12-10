import { expect, type Locator, type Page } from '@playwright/test';
import { LAYOUT_UNIT } from './shell';
import { FIT_SCREENS, SHORT_SCREENS } from './screen-sizes';

// the samples (owner rule, 2026-12-10: the floor is 1280 x 768) live with no fixtures beside them, for the configs
export { FIT_SCREENS, SHORT_SCREENS } from './screen-sizes';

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
	// than such a box (a tab panel in a sticky record pane), as much as that box shows. That box's room is its padding
	// box as laid out (fractional; clientHeight rounds), and a scroll offset snaps to a device pixel, so a control
	// filling it may sit that pixel off its edge
	const sight = await last.evaluate((el) => {
		const box = el.getBoundingClientRect();
		let [top, bottom, end, room] = [box.top, box.bottom, box.right, Infinity];
		for (let p = el.parentElement; p; p = p.parentElement) {
			const style = getComputedStyle(p);
			if (!/auto|scroll|hidden|clip/.test(style.overflowY)) continue;
			const clip = p.getBoundingClientRect();
			[top, bottom, end] = [
				Math.max(top, clip.top),
				Math.min(bottom, clip.bottom),
				Math.min(end, clip.right)
			];
			// only a box that scrolls lets a taller control be reached a part at a time; one that clips cuts it
			const scrolls = /auto|scroll/.test(style.overflowY) && p.scrollHeight > p.clientHeight;
			const padding =
				clip.height - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth);
			if (scrolls) room = Math.min(room, padding);
			if (p.getAttribute('data-shell') === 'screen') break;
		}
		const fills = room < box.height;
		return {
			shown: bottom - top,
			whole: fills ? room : box.height,
			slack: fills ? 1 / devicePixelRatio : 0,
			cut: box.right - end
		};
	});
	expect(
		sight.shown,
		'the last control is in sight, whole or filling the box that scrolls it'
	).toBeGreaterThanOrEqual(sight.whole - sight.slack - LAYOUT_UNIT);
	expect(sight.cut, 'the last control is not past the inline end').toBeLessThanOrEqual(LAYOUT_UNIT);
}

/**
 * `target` lies fully inside what of the screen is in sight, to a layout unit: the one scroller's clip, under the
 * context banners that stick to its top (a control under them is covered).
 */
async function expectInsideScreen(page: Page, target: Locator, what: string): Promise<void> {
	const [sight, box] = await Promise.all([
		page.evaluate(() => {
			const clip = document.querySelector('[data-shell="screen"]')!.getBoundingClientRect();
			const banners = document.querySelector('[data-shell="banners"]')?.getBoundingClientRect();
			return {
				top: Math.max(clip.top, banners?.bottom ?? clip.top),
				bottom: clip.bottom,
				end: clip.right
			};
		}),
		target.boundingBox()
	]);
	expect(box, `${what} is laid out`).not.toBeNull();
	expect(box!.y, `${what} starts inside the screen, under its banners`).toBeGreaterThanOrEqual(
		sight.top - LAYOUT_UNIT
	);
	expect(box!.y + box!.height, `${what} ends inside the screen`).toBeLessThanOrEqual(
		sight.bottom + LAYOUT_UNIT
	);
	expect(box!.x + box!.width, `${what} is not past the inline end`).toBeLessThanOrEqual(
		sight.end + LAYOUT_UNIT
	);
}

/**
 * Below the floor a list beside an open record scrolls as one screen, and the record's pane stays where it is
 * (sticky in the screen, under the context banners): with the screen at its top and again scrolled to the end of the
 * list, the record's heading and its reserved footer (`ActionFooter`) are in sight, and at the end so is the list's
 * last control. `detail` is the record the page must show.
 */
export async function expectOpenRecordStays(page: Page, detail: Locator): Promise<void> {
	await settledScreen(page, detail);
	const screen = page.locator('[data-shell="screen"]');
	const pane = page.locator('[data-region="detail"]');
	const record = async (when: string) => {
		await expectInsideScreen(
			page,
			pane.getByRole('heading', { level: 2 }).first(),
			`${when}, the record's heading`
		);
		await expectInsideScreen(
			page,
			pane.locator('[data-part="footer"]'),
			`${when}, the record's footer`
		);
	};
	await screen.evaluate((s) => s.scrollTo({ top: 0, behavior: 'instant' }));
	await record('at the top');
	const scrolled = await screen.evaluate((s) => {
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
	await record("at the list's end");
}
