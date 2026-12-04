import { expect, test, type Page } from './helpers/test';
import { resetMock } from './helpers/mock';
import {
	barOf,
	box,
	dockOf,
	LAYOUT_UNIT,
	ringBox,
	screenOf,
	signInForShell,
	tabbarOf,
	visit
} from './helpers/shell';

/**
 * Reflow of the real shell (Pebble World, spec 9 "Reflow" and Task 18): at 360, 768, 1093 x 614, 1280 x 720
 * at 200% zoom and 1440 x 900 the shell has no sideways scroll, and the screen's CLIP edges sit exactly at the
 * edges of what is beside it: the top bar's bottom edge, the dock's top edge (bottom dock), the rail's end edge
 * (side dock) or the tab bar's top edge (phone). Boxes are border boxes and the only tolerance is the engine's own
 * layout unit (`LAYOUT_UNIT`: 1/64 px, Firefox 1/60), never a pixel. The first and the
 * last focusable control keep their WHOLE focus ring inside the clip (WCAG 2.4.11), and a dock kept up by its
 * handle never covers the last control's ring.
 *
 * "200% zoom" is what a browser at 200% shows: half the CSS pixels, twice the device pixels (1280 x 720 becomes
 * a 640 x 360 viewport at a device scale factor of 2), so it is the phone shell on a short desk.
 */

// `ringBox` reads the last control's ring two painted frames after its scroll (the reveal at 200% zoom lands a
// frame late in WebKit); the fixed clock's `requestAnimationFrame` is a timer, so this file runs on real frames.
test.use({ fixedClock: 'off' });

const SIZES = [
	{ name: '360 x 780', width: 360, height: 780, scale: 1 },
	{ name: '768 x 1024', width: 768, height: 1024, scale: 1 },
	{ name: '1093 x 614', width: 1093, height: 614, scale: 1 },
	// heights where the bottom dock, placed by its inset plus its height (each snapped apart), overlapped the screen's
	// end by Firefox's 1/60 px (probe of every height 560-1080, 2026-12-04)
	{ name: '1280 x 573', width: 1280, height: 573, scale: 1 },
	{ name: '1000 x 590', width: 1000, height: 590, scale: 1 },
	{ name: '1280 x 720 at 200% zoom', width: 640, height: 360, scale: 2 },
	{ name: '1440 x 900', width: 1440, height: 900, scale: 1 }
] as const;

/** No horizontal scroll anywhere: the document, the desk and the screen. */
async function expectNoSidewaysScroll(page: Page, label: string) {
	const over = await page.evaluate(() => {
		const screen = document.querySelector('[data-shell="screen"]')!;
		return {
			doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			body: document.body.scrollWidth - document.documentElement.clientWidth,
			screen: screen.scrollWidth - screen.clientWidth
		};
	});
	expect(over.doc, `${label}: document`).toBeLessThanOrEqual(0);
	expect(over.body, `${label}: body`).toBeLessThanOrEqual(0);
	expect(over.screen, `${label}: screen`).toBeLessThanOrEqual(0);
}

async function expectPlacement(page: Page, label: string, dock: 'bottom' | 'side') {
	const screen = await box(screenOf(page));
	const bar = await box(barOf(page));
	const vw = page.viewportSize()!.width;
	// The clip starts at the bar's bottom edge. The two are separate boxes the engine snaps to its own layout unit
	// (1/64 px), so they may differ by exactly that unit and by no more: it is the engine's resolution, not slack.
	expect(
		Math.abs(screen.y - bar.bottom),
		`${label}: the screen starts at the bar's bottom edge`
	).toBeLessThanOrEqual(LAYOUT_UNIT);
	expect(bar.x, `${label}: the bar is inside the desk`).toBeGreaterThanOrEqual(0);
	expect(bar.right, `${label}: the bar is inside the desk`).toBeLessThanOrEqual(vw);
	const tabbar = tabbarOf(page);
	if (await tabbar.isVisible()) {
		const t = await box(tabbar);
		expect(screen.bottom, `${label}: the screen ends at or above the tab bar`).toBeLessThanOrEqual(
			t.y
		);
		expect(
			t.y - screen.bottom,
			`${label}: the clip ends at the tab bar's edge`
		).toBeLessThanOrEqual(LAYOUT_UNIT);
		expect(t.x).toBeGreaterThanOrEqual(0);
		expect(t.right).toBeLessThanOrEqual(vw);
		return;
	}
	const nav = await box(dockOf(page));
	expect(nav.x, `${label}: the dock is inside the desk`).toBeGreaterThanOrEqual(0);
	expect(nav.right, `${label}: the dock is inside the desk`).toBeLessThanOrEqual(vw);
	if (dock === 'bottom') {
		expect(screen.bottom, `${label}: the screen ends at or above the dock`).toBeLessThanOrEqual(
			nav.y
		);
		// nothing is wasted: the band is derived from the dock's own size, so the clip ends at its top edge
		expect(nav.y - screen.bottom, `${label}: the clip ends at the dock's edge`).toBeLessThanOrEqual(
			LAYOUT_UNIT
		);
	} else {
		expect(screen.x, `${label}: the screen starts at or after the rail`).toBeGreaterThanOrEqual(
			nav.right
		);
		expect(
			screen.x - nav.right,
			`${label}: the clip starts at the rail's edge`
		).toBeLessThanOrEqual(LAYOUT_UNIT);
		expect(nav.y, `${label}: the rail is below the bar`).toBeGreaterThanOrEqual(bar.bottom);
	}
}

async function expectRingsInside(page: Page, label: string) {
	for (const which of ['first', 'last'] as const) {
		const r = await ringBox(page, which);
		expect(r, `${label}: the screen has a ${which} control`).not.toBeNull();
		const c = r!.clip;
		const g = r!.ring;
		const where = `${label}: ${which} control "${r!.name}"`;
		expect(g.left, `${where}: ring inside the clip (start)`).toBeGreaterThanOrEqual(c.left);
		expect(g.top, `${where}: ring inside the clip (top)`).toBeGreaterThanOrEqual(c.top);
		expect(g.right, `${where}: ring inside the clip (end)`).toBeLessThanOrEqual(c.right);
		expect(g.bottom, `${where}: ring inside the clip (bottom)`).toBeLessThanOrEqual(c.bottom);
	}
}

for (const size of SIZES) {
	test.describe(`reflow at ${size.name}`, () => {
		test.use({
			viewport: { width: size.width, height: size.height },
			deviceScaleFactor: size.scale
		});
		test.beforeEach(async () => {
			await resetMock();
		});

		for (const dock of ['bottom', 'side'] as const)
			test(`${dock} dock: the routes have no sideways scroll and the screen sits at the bar and the dock`, async ({
				page
			}) => {
				await signInForShell(page, { dock });
				for (const route of ['/home', '/settings/users', '/operator/tenants']) {
					await visit(page, route);
					const label = `${route} ${size.name} ${dock}`;
					await expectNoSidewaysScroll(page, label);
					await expectPlacement(page, label, dock);
					// the dashboard has no control of its own to focus; the two lists do
					if (route !== '/home') await expectRingsInside(page, label);
				}
			});
	});
}

test.describe('a dock kept up by its handle never covers the last control (full ring box)', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	const CASES = [
		{ name: 'bottom dock, auto-hide', dock: 'bottom', hide: 'on', width: 1280, height: 800 },
		{ name: 'side dock, auto-hide', dock: 'side', hide: 'on', width: 1280, height: 800 },
		{
			name: 'bottom dock, tucked on a short screen',
			dock: 'bottom',
			hide: 'off',
			width: 1000,
			height: 500
		}
	] as const;
	for (const c of CASES)
		test(c.name, async ({ page }) => {
			await page.setViewportSize({ width: c.width, height: c.height });
			await signInForShell(page, { dock: c.dock, autoHideDock: c.hide });
			await visit(page, '/settings/users');
			const handle = page.locator('[data-shell="dock"] [data-dock-handle]');
			await expect(handle).toBeVisible();
			await handle.click();
			await expect(handle).toHaveAttribute('aria-pressed', 'true');
			await page.mouse.move(c.width / 2, 10); // away from the dock
			await page.waitForTimeout(400); // the slide
			const last = await ringBox(page, 'last');
			expect(last).not.toBeNull();
			const g = last!.ring;
			const overlaps = async (l: ReturnType<typeof page.locator>, what: string) => {
				const b = await box(l);
				const hit = g.left < b.right && g.right > b.x && g.top < b.bottom && g.bottom > b.y;
				expect(hit, `the last control's ring is not under the ${what}`).toBe(false);
			};
			await overlaps(dockOf(page), 'dock');
			await overlaps(handle, 'handle');
			// and the clip still holds the whole ring
			expect(g.bottom).toBeLessThanOrEqual(last!.clip.bottom);
			expect(g.right).toBeLessThanOrEqual(last!.clip.right);
		});
});
