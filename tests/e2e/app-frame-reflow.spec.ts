import type { Locator } from '@playwright/test';
import { expect, test, type Page } from './helpers/test';
import { expectOpenRecordStays, FIT_SCREENS, SHORT_SCREENS } from './helpers/screens';
import { LAYOUT_UNIT } from './helpers/shell';
import { scrollSettled } from './helpers/page-settled-waits';

/**
 * The layout patterns on the catalogue fixture `/styleguide/layout` (Pebble World, spec 7.2 and 9 "Reflow"):
 *
 *  - `AppFrame` follows ITS OWN width (a size container named `app-frame`), not the viewport's: three panes in a
 *    box of 1200 px, two at 800, one at 500, on the same wide viewport;
 *  - in one pane the list stays and the record opens as a bottom sheet (a Back control closes it, Escape closes it
 *    and focus returns to the opener);
 *  - `WidgetGrid` has 12 columns from 1100 px of its own width, 6 from 760 and 1 below, and a card's span is
 *    clamped to the columns that exist (8 of 12 becomes 6 of 6, then the full width);
 *  - `ListRow` keeps its title and its amount visible at 320 px;
 *  - no sideways scroll at 360 and at 1280 x 720 at 200% zoom, no document scroll on the fit screens, and no sideways
 *    scroll on the short ones.
 *
 * "200% zoom" is what a browser at 200% shows: half the CSS pixels, twice the device pixels (1280 x 720 becomes
 * a 640 x 360 viewport at a device scale factor of 2).
 *
 * The fixture takes `?section=frame|widgets`, `?width=<px>` (the box's own width) and `?detail=open`.
 */

type Box = { x: number; y: number; width: number; height: number };
const box = async (l: Locator): Promise<Box> => {
	const b = await l.boundingBox();
	if (!b) throw new Error('not rendered');
	return b;
};

async function open(page: Page, query: string, size = { width: 1536, height: 730 }) {
	// Reduced motion: base.css zeroes the durations, so a sheet is at rest the moment it is visible. Measured
	// during its 200 ms slide-in, a bottom sheet is 40 px low and "inside the viewport" fails by the animation.
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.setViewportSize(size);
	await page.goto(`/styleguide/layout${query}`);
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
}

const region = (page: Page, name: string) => page.locator(`[data-region="${name}"]`);

/** No horizontal scroll anywhere: the document, the body and the frame. */
async function expectNoSidewaysScroll(page: Page, label: string) {
	const over = await page.evaluate(() => {
		const frame = document.querySelector('[data-slot="app-frame"], [data-slot="widget-grid"]')!;
		return {
			doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			body: document.body.scrollWidth - document.documentElement.clientWidth,
			frame: frame.scrollWidth - frame.clientWidth
		};
	});
	expect(over.doc, `${label}: document`).toBeLessThanOrEqual(0);
	expect(over.body, `${label}: body`).toBeLessThanOrEqual(0);
	expect(over.frame, `${label}: frame`).toBeLessThanOrEqual(0);
}

test.describe('AppFrame follows its own width', () => {
	test('1200 px: three panes side by side, nav then list then detail', async ({ page }) => {
		await open(page, '?width=1200');
		const [nav, list, detail] = await Promise.all(
			['nav', 'list', 'detail'].map(async (n) => {
				await expect(region(page, n)).toBeVisible();
				return box(region(page, n));
			})
		);
		expect(nav!.x).toBeLessThan(list!.x);
		expect(list!.x).toBeLessThan(detail!.x);
		expect(Math.abs(nav!.y - list!.y)).toBeLessThanOrEqual(LAYOUT_UNIT);
		expect(Math.abs(list!.y - detail!.y)).toBeLessThanOrEqual(LAYOUT_UNIT);
		await expectNoSidewaysScroll(page, '1200');
	});

	test('800 px: two panes, the nav a row above them', async ({ page }) => {
		await open(page, '?width=800');
		const nav = await box(region(page, 'nav'));
		const list = await box(region(page, 'list'));
		const detail = await box(region(page, 'detail'));
		expect(nav.y + nav.height).toBeLessThanOrEqual(list.y + LAYOUT_UNIT);
		expect(list.x).toBeLessThan(detail.x);
		expect(Math.abs(list.y - detail.y)).toBeLessThanOrEqual(LAYOUT_UNIT);
		await expectNoSidewaysScroll(page, '800');
	});

	test('500 px: one pane, the list; the record opens as a sheet, Escape closes it and focus returns', async ({
		page
	}) => {
		await open(page, '?width=500');
		const sheet = page.locator('[data-slot="sheet-content"]');
		const opener = page.getByRole('button', { name: 'Open order' });
		await expect(region(page, 'list')).toBeVisible();
		await expect(region(page, 'detail')).toHaveCount(0);
		await expect(sheet).toHaveCount(0);
		await opener.click();
		await expect(sheet).toBeVisible();
		await expect(sheet).toContainText('Order detail');
		await expect(sheet).toHaveAttribute('data-side', 'bottom');
		// the sheet sits inside the viewport, at the bottom edge, once its open animation has ended
		await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
		const s = await box(sheet);
		const vh = page.viewportSize()!.height;
		expect(s.y + s.height).toBeLessThanOrEqual(vh + LAYOUT_UNIT);
		await page.keyboard.press('Escape');
		await expect(sheet).toHaveCount(0);
		await expect(opener).toBeFocused();
		// the same frame in two panes shows the detail beside the list and never a sheet
		await open(page, '?width=800');
		await expect(region(page, 'detail')).toBeVisible();
		await page.getByRole('button', { name: 'Open order' }).click();
		await expect(sheet).toHaveCount(0);
		await expectNoSidewaysScroll(page, '800');
	});

	test('500 px: ?detail=open starts with the sheet open, its Back button closes it', async ({
		page
	}) => {
		await open(page, '?width=500&detail=open');
		const sheet = page.locator('[data-slot="sheet-content"]');
		await expect(sheet).toBeVisible();
		await sheet.getByRole('button', { name: 'Back' }).click();
		await expect(sheet).toHaveCount(0);
		await expect(region(page, 'list')).toBeVisible();
	});

	test('widening the frame from one pane to two swaps the sheet for the pane', async ({ page }) => {
		await open(page, '?width=500&detail=open', { width: 1920, height: 945 });
		await expect(page.locator('[data-slot="sheet-content"]')).toBeVisible();
		await page
			.getByTestId('box')
			.evaluate((el) => ((el as HTMLElement).style.inlineSize = '900px'));
		await expect(page.locator('[data-slot="sheet-content"]')).toHaveCount(0);
		await expect(region(page, 'detail')).toBeVisible();
	});

	test('the footer stays at the bottom of the frame and never overlaps a pane', async ({
		page
	}) => {
		await open(page, '?width=1200');
		const footer = await box(region(page, 'footer'));
		const list = await box(region(page, 'list'));
		expect(list.y + list.height).toBeLessThanOrEqual(footer.y + LAYOUT_UNIT);
	});

	test('a form footer inside a narrow pane stacks by the pane, not by the viewport', async ({
		page
	}) => {
		// a 1280 px viewport (a viewport rule at 40rem would say "row") and a two-pane frame whose list pane is far
		// narrower than 40rem: the footer asks its own container, so it stacks
		await open(page, '?width=800&paneFooter=1', { width: 1280, height: 800 });
		const footer = page.getByTestId('pane-footer');
		await expect(footer).toBeVisible();
		const m = await footer.evaluate((el) => ({
			viewport: window.innerWidth,
			frame: el.parentElement!.getBoundingClientRect().width,
			direction: getComputedStyle(el).flexDirection,
			rem: parseFloat(getComputedStyle(document.documentElement).fontSize)
		}));
		expect(
			m.viewport / m.rem,
			'the viewport is where the old rule says row'
		).toBeGreaterThanOrEqual(40);
		expect(m.frame / m.rem, 'the pane is where the container rule says column').toBeLessThan(40);
		expect(m.direction).toBe('column');
	});

	test('a focused first list row shows its whole ring: the pane does not clip it', async ({
		page
	}) => {
		await open(page, '?width=1200');
		const first = region(page, 'list').locator('[data-slot="list-row"] a').first();
		// WebKit's Tab skips links by default (Safari's "Press Tab to highlight each item" is off), so the key press
		// only sets the keyboard modality and the link takes focus by script: :focus-visible then matches in every engine
		await page.keyboard.press('Tab');
		await first.focus();
		await expect(first).toBeFocused();
		const ring = await first.evaluate((el) => {
			const shadow = getComputedStyle(el).boxShadow;
			return { inset: shadow.includes('inset'), has: shadow !== 'none' };
		});
		expect(ring.has, 'a focus ring is drawn').toBe(true);
		// an outset ring paints 2 px outside the link's box: that box, grown by the ring, has to stay in the pane
		const grow = ring.inset ? 0 : 2;
		const row = await box(first);
		const pane = await box(region(page, 'list'));
		expect(row.x - grow, 'inline start').toBeGreaterThanOrEqual(pane.x - LAYOUT_UNIT);
		expect(row.x + row.width + grow, 'inline end').toBeLessThanOrEqual(
			pane.x + pane.width + LAYOUT_UNIT
		);
		expect(row.y - grow, 'block start').toBeGreaterThanOrEqual(pane.y - LAYOUT_UNIT);
	});
});

test.describe('SectionNav never wraps: segmented when it fits, a popover when it does not', () => {
	const nav = (page: Page) => page.getByRole('navigation', { name: 'Order views' });
	const trigger = (page: Page) => page.locator('[data-section-nav-trigger]');

	test('three items at 360: a segmented row on a single line, every name whole (it scrolls inside, never cuts)', async ({
		page
	}) => {
		await open(page, '?width=320&views=3', { width: 360, height: 780 });
		const links = nav(page).locator('ul > li > a');
		await expect(links).toHaveCount(3);
		const tops = await links.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
		expect(new Set(tops.map((t) => Math.round(t))).size, 'one line').toBe(1);
		await expect(trigger(page)).toHaveCount(0);
		// names always show (I-L3): no ellipsis, no clipping box around a label; each label sits whole inside its link
		const cut = await links.evaluateAll((els) =>
			els.flatMap((a) => {
				const label = a.querySelector('span')!;
				const cs = getComputedStyle(label);
				const l = label.getBoundingClientRect();
				const box = a.getBoundingClientRect();
				return [
					cs.textOverflow === 'ellipsis' ? `${label.textContent}: ellipsis` : '',
					cs.whiteSpace !== 'nowrap' ? `${label.textContent}: wraps in the row` : '',
					l.right > box.right + 1 || l.left < box.left - 1 ? `${label.textContent}: spills` : '',
					a.scrollWidth > a.clientWidth + 1 ? `${label.textContent}: link clips` : ''
				].filter(Boolean);
			})
		);
		expect(cut, 'labels truncated or clipped').toEqual([]);
		// the bar scrolls inside itself when the names do not fit, so the page does not
		await expect(nav(page).locator('ul').first().locator('xpath=..')).toHaveAttribute(
			'data-scroll-inside',
			''
		);
		await expectNoSidewaysScroll(page, 'segmented 320');
	});

	// the dock's cue, the same everywhere (owner, 2026-12-04): a fade and an arrow at each edge that has more
	test('four items in a 300 px box: the row scrolls inside its tray with the cue, and the arrows reach every item', async ({
		page
	}) => {
		await open(page, '?width=300&views=4', { width: 360, height: 780 });
		const tray = nav(page).locator('[data-section-nav-row]');
		const row = tray.locator('[data-scroll-inside]');
		const cue = (side: 'back' | 'forward') => tray.locator(`[data-scroll-cue="${side}"]`);
		expect(
			await row.evaluate((e) => e.scrollWidth - e.clientWidth),
			'the row overflows'
		).toBeGreaterThan(1);
		await expect(cue('forward')).toBeVisible();
		await expect(cue('back')).toBeHidden();
		await expect(cue('forward')).toHaveAccessibleName('Show more sections');
		await expect(tray).toHaveAttribute('data-scroll-forward', 'true');
		expect(await row.evaluate((e) => getComputedStyle(e).maskImage)).toContain('gradient');
		const at = () => row.evaluate((e) => e.scrollLeft);
		// (shown: its `data-hidden`, not its paint, which fades out after its edge is reached)
		const shown = (side: 'back' | 'forward') =>
			cue(side).evaluate((b) => !b.hasAttribute('data-hidden'));
		for (let press = 0; press < 6 && (await shown('forward')); press++) {
			const from = await at();
			await cue('forward').click();
			await expect.poll(at).not.toBe(from);
			await scrollSettled(page, '[data-section-nav-row] > [data-scroll-inside]');
		}
		await expect(cue('forward')).toBeHidden();
		await expect(cue('back')).toBeVisible();
		await expect(cue('back')).toHaveAccessibleName('Show earlier sections');
		// the last item is whole in view, clear of the back arrow
		const clear = await nav(page)
			.locator('ul > li > a')
			.last()
			.evaluate((a) => {
				const r = a.getBoundingClientRect();
				const list = a.closest('[data-scroll-inside]')!.getBoundingClientRect();
				const back = a
					.closest('[data-section-nav-row]')!
					.querySelector('[data-scroll-cue="back"]')!;
				return r.right <= list.right + 0.5 && r.left >= back.getBoundingClientRect().right - 0.5;
			});
		expect(clear).toBe(true);
		await expectNoSidewaysScroll(page, 'segmented 300 with the cue');
	});

	// controller, 2026-12-04: the row lies inside the page's scroller, so a vertical wheel over it scrolls the page
	test('a vertical wheel over a row with more to show scrolls the page, not the row', async ({
		page
	}) => {
		await open(page, '?width=300&views=4', { width: 360, height: 420 });
		const row = nav(page).locator('[data-section-nav-row] > [data-scroll-inside]');
		await expect(nav(page).locator('[data-scroll-cue="forward"]')).toBeVisible();
		// the page's scroller: the row's nearest ancestor that scrolls up and down, or the document
		const scrollerTop = () =>
			row.evaluate((e) => {
				let el: Element | null = e.parentElement;
				while (
					el &&
					!(
						['auto', 'scroll'].includes(getComputedStyle(el).overflowY) &&
						el.scrollHeight > el.clientHeight
					)
				)
					el = el.parentElement;
				return (el ?? document.scrollingElement!).scrollTop;
			});
		const b = await box(row);
		await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
		const from = await scrollerTop();
		await page.mouse.wheel(0, 100);
		await expect.poll(scrollerTop).toBeGreaterThan(from);
		expect(await row.evaluate((e) => e.scrollLeft)).toBe(0);
	});

	test('six items at 500 px: a popover trigger naming the current item, the list opens on click', async ({
		page
	}) => {
		await open(page, '?width=500&views=6');
		await expect(trigger(page)).toBeVisible();
		await expect(nav(page).locator('ul').first()).toBeHidden();
		await trigger(page).click();
		const menu = page.locator('[data-slot="popover-content"]');
		await expect(menu.getByRole('link')).toHaveCount(6);
		await page.keyboard.press('Escape');
		await expect(menu).toHaveCount(0);
		await expect(trigger(page)).toBeFocused();
	});

	test('six items at 800 px: the segmented row on one line, no trigger', async ({ page }) => {
		await open(page, '?width=800&views=6');
		await expect(trigger(page)).toBeHidden();
		const links = nav(page).locator('ul > li > a');
		await expect(links.first()).toBeVisible();
		const tops = await links.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
		expect(new Set(tops.map((t) => Math.round(t))).size, 'one line').toBe(1);
	});

	test('six items at 1200 px: a vertical list, no trigger', async ({ page }) => {
		await open(page, '?width=1200&views=6');
		await expect(trigger(page)).toBeHidden();
		const tops = await nav(page)
			.locator('ul > li > a')
			.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
		expect(new Set(tops.map((t) => Math.round(t))).size, 'one row each').toBe(6);
		// a long name wraps in the vertical list instead of being cut
		const white = await nav(page)
			.locator('ul > li > a > span')
			.first()
			.evaluate((el) => [getComputedStyle(el).whiteSpace, getComputedStyle(el).textOverflow]);
		expect(white).toEqual(['normal', 'clip']);
	});
});

test.describe('the steps follow the container, not the viewport', () => {
	test('a 500 px box on a wide viewport is one pane; the same box at 1200 px is three', async ({
		page
	}) => {
		await open(page, '?width=500', { width: 1920, height: 945 });
		await expect(region(page, 'detail')).toBeHidden();
		await open(page, '?width=1200', { width: 1920, height: 945 });
		await expect(region(page, 'detail')).toBeVisible();
	});
});

test.describe('WidgetGrid spans clamp to the columns it has', () => {
	const cards = (page: Page) => ({
		wide: page.getByTestId('wide-card'),
		narrow: page.getByTestId('narrow-card'),
		full: page.getByTestId('full-card')
	});

	test('1200 px: 12 columns, 8 and 4 share a row, the full card is below', async ({ page }) => {
		await open(page, '?section=widgets&width=1200');
		const { wide, narrow, full } = cards(page);
		const [w, n, f] = [await box(wide), await box(narrow), await box(full)];
		expect(Math.abs(w.y - n.y)).toBeLessThanOrEqual(LAYOUT_UNIT);
		expect(w.width).toBeGreaterThan(n.width);
		expect(w.width).toBeLessThan(f.width);
		expect(f.y).toBeGreaterThan(w.y);
		// 8 + 4 fill the row: the two cards and the gap are the full card's width
		expect(Math.abs(w.width + n.width + (n.x - (w.x + w.width)) - f.width)).toBeLessThanOrEqual(1);
	});

	test('800 px: 6 columns, a span of 8 becomes the whole row', async ({ page }) => {
		await open(page, '?section=widgets&width=800');
		const { wide, narrow, full } = cards(page);
		const [w, n, f] = [await box(wide), await box(narrow), await box(full)];
		expect(Math.abs(w.width - f.width)).toBeLessThanOrEqual(LAYOUT_UNIT);
		// a span of 4 of 6 sits on a row of its own, narrower than the row
		expect(n.y).toBeGreaterThan(w.y);
		expect(n.width).toBeLessThan(f.width);
	});

	test('500 px: one column, every card the full width, stacked', async ({ page }) => {
		await open(page, '?section=widgets&width=500');
		const { wide, narrow, full } = cards(page);
		const [w, n, f] = [await box(wide), await box(narrow), await box(full)];
		expect(Math.abs(w.width - f.width)).toBeLessThanOrEqual(LAYOUT_UNIT);
		expect(Math.abs(n.width - f.width)).toBeLessThanOrEqual(LAYOUT_UNIT);
		expect(n.y).toBeGreaterThan(w.y);
		expect(f.y).toBeGreaterThan(n.y);
		await expectNoSidewaysScroll(page, 'widgets 500');
	});
});

test.describe('ListRow keeps its title and amount at 320 px', () => {
	test('both are visible, on screen, and neither is cut to nothing', async ({ page }) => {
		await open(page, '?width=320', { width: 360, height: 780 });
		const row = page.locator('[data-slot="list-row"]').first();
		await expect(row).toBeVisible();
		const rowBox = await box(row);
		for (const part of ['title', 'amount']) {
			const el = row.locator(`[data-part="${part}"]`);
			await expect(el).toBeVisible();
			const b = await box(el);
			expect(b.width, `${part} has width`).toBeGreaterThan(0);
			expect(b.x, `${part} starts inside the row`).toBeGreaterThanOrEqual(rowBox.x);
			expect(b.x + b.width, `${part} ends inside the row`).toBeLessThanOrEqual(
				rowBox.x + rowBox.width + LAYOUT_UNIT
			);
		}
		// the amount is whole: nothing of it is clipped
		const clipped = await row
			.locator('[data-part="amount"]')
			.evaluate((el) => el.scrollWidth - el.clientWidth);
		expect(clipped).toBeLessThanOrEqual(0);
		// the title shows at least a few characters of its own text
		const titleWidth = (await box(row.locator('[data-part="title"]'))).width;
		expect(titleWidth).toBeGreaterThan(40);
	});
});

const REFLOW = [
	{ name: '360 x 780', width: 360, height: 780, scale: 1 },
	{ name: '1280 x 720 at 200% zoom', width: 640, height: 360, scale: 2 }
] as const;
for (const size of REFLOW) {
	test.describe(`reflow at ${size.name}`, () => {
		test.use({
			viewport: { width: size.width, height: size.height },
			deviceScaleFactor: size.scale
		});

		for (const section of ['frame', 'widgets'])
			test(`${section}: no sideways scroll, names and amounts visible`, async ({ page }) => {
				await page.goto(`/styleguide/layout?section=${section}`);
				await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
				await expectNoSidewaysScroll(page, `${section} ${size.name}`);
				if (section === 'frame') {
					const row = page.locator('[data-slot="list-row"]').first();
					await expect(row.locator('[data-part="title"]')).toBeVisible();
					await expect(row.locator('[data-part="amount"]')).toBeVisible();
				}
			});
	});
}

test.describe('screen fit: no document scroll from 1280 x 768 up; below it, no sideways scroll', () => {
	for (const screen of [...FIT_SCREENS, ...SHORT_SCREENS])
		for (const section of ['frame', 'widgets'])
			test(`${section} at ${screen.name}`, async ({ page }) => {
				await open(page, `?section=${section}`, screen);
				const over = await page.evaluate(() => ({
					x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
					y: document.documentElement.scrollHeight - document.documentElement.clientHeight
				}));
				expect(over.x).toBeLessThanOrEqual(0);
				// below the floor the page may scroll (the fixture is not in the shell: its document is the scroller)
				if (FIT_SCREENS.some((fit) => fit.name === screen.name))
					expect(over.y).toBeLessThanOrEqual(0);
			});
});

test.describe('below the floor, the sticky detail pane and the frame footer', () => {
	// review M-6: the frame's own footer row ends the detail pane's grid area above it, so the pane's room takes it
	// off; on the shell fixture (the real desk and screen), a long list, a record open and the frame's footer
	test(`${SHORT_SCREENS[0].name}: the open record stays in sight at the top and at the end of the list`, async ({
		page
	}) => {
		await page.setViewportSize(SHORT_SCREENS[0]);
		await page.goto('/styleguide/shell?app=orders&frame=footer');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expect(page.locator('[data-region="footer"]')).toBeVisible();
		await expectOpenRecordStays(page, page.getByTestId('frame-detail'));
	});
});
