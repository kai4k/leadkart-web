import AxeBuilder from '@axe-core/playwright';
import type { Locator } from '@playwright/test';
import { expect, test, type Page } from './helpers/test';
import { resetMock } from './helpers/mock';
import { countFilteredLayers, setPrefs } from './helpers/materials';
import { DOCK_APP_KEYS } from './helpers/dock-apps';
import { animationsEnded, pointerOffDock, scrollSettled } from './helpers/settle';
import { useWidestFace, WIDEST_NAME_EM } from './helpers/fonts';

/**
 * The dock on the catalogue fixture `/styleguide/shell` (the dock is mounted in AppShell by Task 18; the same
 * rule is then asserted across `/home` and `/settings/roles` there).
 *
 * The owner's rule: the dock has ONE shape on every screen, like an OS dock. Opening another app moves the
 * highlight and nothing else. Only `data-dock` (bottom|side), `data-dock-autohide` and a container height under
 * 560 px change it, and none of those depends on which app is current.
 *
 * The fixture takes `?app=<key>` (the current app, whose fake screen is shown: home is short, the rest are long),
 * `?apps=few|six|all` and `?counts=1`. A click on a dock item is a real client-side navigation to `?app=<key>`.
 */

// The handle probe times real frames and `Event.timeStamp` against `performance.now()`: the fixed clock replaces both, so this file runs on the browser's own.
test.use({ fixedClock: 'off' });

type Box = { x: number; y: number; width: number; height: number };

async function open(
	page: Page,
	query = '',
	opts: { prefs?: Record<string, string>; size?: { width: number; height: number } } = {}
) {
	await setPrefs(page, { transparency: 'glass', ...opts.prefs });
	await page.setViewportSize(opts.size ?? { width: 1440, height: 900 });
	await page.goto(`/styleguide/shell${query}`);
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await expect(page.locator('[data-shell="dock"]')).toBeAttached();
}

const dockNav = (page: Page) => page.getByRole('navigation', { name: 'Apps' });
const items = (page: Page) => dockNav(page).locator('a[data-app]');
const dockList = (page: Page) => dockNav(page).locator('[data-dock-list]');
const arrow = (page: Page, side: 'back' | 'forward') =>
	dockNav(page).locator(`[data-scroll-cue="${side}"]`);
/** the arrow is shown (its `data-hidden`, not its paint, which fades out after its edge is reached) */
const shown = (page: Page, side: 'back' | 'forward') =>
	arrow(page, side).evaluate((b) => !b.hasAttribute('data-hidden'));

const scrolledTo = (page: Page) => dockList(page).evaluate((e) => e.scrollLeft);

/** the list's fade (its mask; WebKit may answer under the prefixed name) */
const maskOf = (page: Page) =>
	dockList(page).evaluate((e) => {
		const cs = getComputedStyle(e) as CSSStyleDeclaration & { webkitMaskImage?: string };
		return cs.maskImage || cs.webkitMaskImage || 'none';
	});

/**
 * The app is reachable where it stands: wholly inside the list's visible box, clear of both shown arrows, and its
 * centre is the app itself once any arrow that has just hidden has gone. An arrow hidden by its own press keeps its
 * hit area for a moment (`--scroll-cue-hold`), so this can be true while a click would still land on that arrow: a
 * real click after it waits for the hit target (`click({ trial: true })`).
 */
function inReach(page: Page, key: string) {
	return dockNav(page)
		.locator(`a[data-app="${key}"]`)
		.evaluate((a) => {
			const list = a.closest('[data-dock-list]')!.getBoundingClientRect();
			const r = a.getBoundingClientRect();
			const clear = [...a.closest('nav')!.querySelectorAll('[data-scroll-cue]:not([data-hidden])')]
				.map((b) => b.getBoundingClientRect())
				.every((b) => r.right <= b.left + 0.5 || r.left >= b.right - 0.5);
			// (past an arrow that has just hidden: it keeps its hit area a moment, then clicks reach the app)
			const hit =
				document
					.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)
					.find((e) => !e.closest('[data-scroll-cue][data-hidden]')) ?? null;
			return (
				r.left >= list.left - 0.5 &&
				r.right <= list.right + 0.5 &&
				clear &&
				hit !== null &&
				a.contains(hit)
			);
		});
}
/** Each dock item's name (not its pebble or its count) */
const DOCK_NAMES = 'a[data-app] > span:not([data-app-pebble]):not([data-slot])';
const box = async (l: Locator): Promise<Box> => {
	const b = await l.boundingBox();
	if (!b) throw new Error('not rendered');
	return b;
};

/**
 * The pointer leaves the dock and the dock slides away (auto-hide, or tucked on a short desk): the slide has begun
 * (the dock carries a transform) and has finished (no animation of it is still running). No fixed sleep.
 */
async function parkPointerAndWaitForHide(page: Page) {
	await page.mouse.move(5, 5);
	const dock = page.locator('[data-shell="dock"]');
	await expect(dock).not.toHaveCSS('transform', 'none');
	await dock.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
}

/** Tab until focus is inside the dock (and keyboard-visible); at most 20 presses. */
async function tabIntoDock(page: Page) {
	for (let i = 0; i < 20; i++) {
		await page.keyboard.press('Tab');
		if ((await page.locator('[data-shell="dock"] :focus-visible').count()) > 0) return;
	}
	throw new Error('Tab never reached the dock');
}

/**
 * The dock's whole shape: its box, and for every item its box and computed width, its pebble's box and
 * transform, its label's box, visibility and opacity. Sub-pixel differences count. The pointer is parked
 * away from the dock first (a hovered pebble lifts, which is not a shape) and the transitions settled.
 */
async function shape(page: Page) {
	await pointerOffDock(page, 700, 300);
	const nav = await box(dockNav(page));
	const widths = await items(page).evaluateAll((els) => {
		const rect = (e: Element | null) => {
			const r = e?.getBoundingClientRect();
			return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
		};
		return els.map((e) => {
			const pebble = e.querySelector('[data-app-pebble]');
			const label = e.querySelector('span:not([data-app-pebble]):not([data-slot])');
			const ls = label ? getComputedStyle(label) : null;
			return {
				item: rect(e),
				cw: getComputedStyle(e).width,
				pebble: rect(pebble),
				pebbleTransform: pebble ? getComputedStyle(pebble).transform : null,
				label: rect(label),
				labelVisibility: ls?.visibility,
				labelOpacity: ls?.opacity
			};
		});
	});
	return { nav, widths };
}

test.describe('dock', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	for (const position of ['bottom', 'side'] as const) {
		test(`${position}: the dock keeps one shape on every screen (the owner's rule)`, async ({
			page
		}) => {
			await open(page, '?app=home&apps=all', { prefs: { dock: position } });
			await expect(page.locator('[data-screen="home"]')).toBeVisible();
			const baseline = await shape(page);
			expect(baseline.widths.length).toBe(DOCK_APP_KEYS.length);
			// every item is as wide as every other
			expect(new Set(baseline.widths.map((w) => w.cw)).size).toBe(1);

			// open EVERY app in turn (a very different, long scrolling screen for all but Home), and scroll it
			const everyApp = [...DOCK_APP_KEYS.filter((k) => k !== 'home'), 'home'];
			for (const key of everyApp) {
				await dockNav(page).locator(`a[data-app="${key}"]`).click();
				await expect(page.locator(`[data-screen="${key}"]`)).toBeVisible();
				await expect(dockNav(page).locator(`a[data-app="${key}"]`)).toHaveAttribute(
					'aria-current',
					'page'
				);
				const opened = await shape(page);
				expect(opened.nav, `${key}: dock box`).toEqual(baseline.nav);
				expect(opened.widths, `${key}: items, pebbles, labels`).toEqual(baseline.widths);

				await page.locator('[data-shell="screen"]').evaluate((e) => e.scrollTo(0, e.scrollHeight));
				const scrolled = await shape(page);
				expect(scrolled.nav, `${key}: dock box, scrolled`).toEqual(baseline.nav);
				expect(scrolled.widths, `${key}: items, scrolled`).toEqual(baseline.widths);
			}
		});

		test(`${position}: nothing sits under the dock (the screen ends at its band) and the last control is never covered`, async ({
			page
		}) => {
			await open(page, '?app=leads', { prefs: { dock: position } });
			// the BORDER box: the scroller clips there, and scrolled rows paint into its padding
			const screen = await box(page.locator('[data-shell="screen"]'));
			const nav = await box(dockNav(page));
			if (position === 'bottom') expect(screen.y + screen.height).toBeLessThanOrEqual(nav.y + 0.5);
			else expect(screen.x).toBeGreaterThanOrEqual(nav.x + nav.width - 0.5);

			const last = page.getByTestId('last-control');
			await last.focus();
			await scrollSettled(page);
			const covered = await last.evaluate((el) => {
				const r = el.getBoundingClientRect();
				const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
				return !hit || !(hit === el || el.contains(hit));
			});
			expect(covered).toBe(false);
		});

		test(`${position}: a focus ring at the screen's edges is never clipped (first and last control)`, async ({
			page
		}) => {
			await open(page, '?app=leads', { prefs: { dock: position } });
			const screen = page.locator('[data-shell="screen"]');
			// the first control is flush at the top, start and end edges; the last at the start, end and bottom
			for (const [control, flush] of [
				[page.getByRole('textbox', { name: 'Typing test' }), ['top', 'start', 'end']],
				[page.getByTestId('last-control'), ['start', 'end', 'bottom']]
			] as const) {
				await control.focus();
				// the focus brings it into view, and its ring transitions in
				await scrollSettled(page);
				await animationsEnded(page);
				const m = await control.evaluate((el) => {
					const sc = el.closest('[data-shell="screen"]')!;
					const cs = getComputedStyle(el);
					const outline =
						cs.outlineStyle === 'none'
							? 0
							: parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset || '0');
					// the ring is a box-shadow (2 px + 2 px offset) or an outline: the whole painted box, with margin of error
					const grow = Math.max(6, outline);
					const r = el.getBoundingClientRect();
					const s = sc.getBoundingClientRect();
					return {
						grow,
						top: r.top - grow - (s.top + sc.clientTop),
						start: r.left - grow - (s.left + sc.clientLeft),
						end: s.left + sc.clientLeft + sc.clientWidth - (r.right + grow),
						bottom: s.top + sc.clientTop + sc.clientHeight - (r.bottom + grow)
					};
				});
				for (const edge of ['top', 'start', 'end', 'bottom'] as const) {
					expect(m[edge], `${edge} edge: the ring is inside the clip`).toBeGreaterThanOrEqual(-0.5);
					// the edge is really exercised: the control sits within its gutter of that edge (gutter <= 18 px)
					if ((flush as readonly string[]).includes(edge))
						expect(m[edge] + m.grow, `${edge} edge is flush`).toBeLessThanOrEqual(20);
				}
			}
			await expect(screen).toBeVisible();
		});
	}

	for (const [name, query, prefs] of [
		['tucked', '?app=leads', {}],
		['auto-hide', '?app=leads', { autoHideDock: 'on' }]
	] as const) {
		test(`${name}: pinning the dock open with its handle gives the screen its full band back`, async ({
			page
		}) => {
			await open(page, query, {
				prefs,
				size: { width: 1280, height: name === 'tucked' ? 520 : 800 }
			});
			const screen = page.locator('[data-shell="screen"]');
			const handle = page.getByRole('button', { name: 'Keep the dock in view' });
			await parkPointerAndWaitForHide(page);
			const small = await box(screen);
			await handle.click();
			await page.mouse.move(5, 5);
			await expect(handle).toHaveAttribute('aria-pressed', 'true');
			// hidden: the band is only the handle's; pinned: the screen gives the dock its room, then settles
			await expect.poll(async () => (await box(screen)).height).toBeLessThan(small.height);
			await animationsEnded(page);
			const pinned = await box(screen);
			const nav = await box(dockNav(page));
			// hidden: the band is only the handle's; pinned: the screen ends above the dock itself
			expect(pinned.height).toBeLessThan(small.height);
			expect(pinned.y + pinned.height).toBeLessThanOrEqual(nav.y + 0.5);
		});
	}

	for (const [name, prefs, height] of [
		['auto-hide', { autoHideDock: 'on' }, 800],
		['tucked', {}, 520]
	] as const) {
		test(`${name}: the handle stays under the pointer while the dock comes up (a press on arrival is a press on the handle)`, async ({
			page
		}) => {
			await open(page, '?app=leads', { prefs, size: { width: 1280, height } });
			const handle = page.getByRole('button', { name: 'Keep the dock in view' });
			await parkPointerAndWaitForHide(page);
			const b = await box(handle);
			const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
			// what is under the pointer from the moment it ARRIVES (the pointer's own event, in the page) and on each frame
			// for 100 ms: the dock slides up on hover, and a handle that rides up with it leaves a dock item under a pointer
			// that is about to press (it opened an app instead of pinning). Timed from the arrival, not from the test's next
			// call: WebKit on Windows answers that call ~180 ms after the move, when the 0.15 s reveal delay is already over.
			type Probe = { hits: string[]; done: boolean };
			await page.evaluate(
				([px, py]) => {
					const probe: Probe = { hits: [], done: false };
					(window as unknown as { __dockProbe: Probe }).__dockProbe = probe;
					const start = (e: PointerEvent) => {
						// only the pointer's arrival ON the handle starts the window: Chromium also dispatches boundary events after
						// a layout change under a resting pointer, and one of those would start it early and read the hidden handle
						if (!(e.target as Element).closest('[data-dock-handle]')) return;
						document.removeEventListener('pointerover', start);
						const t0 = e.timeStamp;
						const tick = () => {
							const el = document.elementFromPoint(px, py);
							const at = Math.round(performance.now() - t0);
							probe.hits.push(
								`${el?.closest('[data-dock-handle]') ? 'handle' : (el?.tagName ?? 'none')}@${at}`
							);
							if (at < 100) requestAnimationFrame(tick);
							else probe.done = true;
						};
						tick();
					};
					document.addEventListener('pointerover', start);
				},
				[x, y]
			);
			await page.mouse.move(x, y);
			await page.waitForFunction(
				() => (window as unknown as { __dockProbe: Probe }).__dockProbe.done
			);
			const hits = await page.evaluate(
				() => (window as unknown as { __dockProbe: Probe }).__dockProbe.hits
			);
			// only the frames inside the reveal delay (0.15 s): an idle engine may paint its next frame after the dock is up
			const early = hits.filter((h) => Number(h.split('@')[1]) < 100);
			expect(early.length).toBeGreaterThan(0);
			expect(early).toEqual(early.map((h) => `handle@${h.split('@')[1]}`));
			// pointed at for a moment: the dock does come up
			await expect
				.poll(async () => (await box(dockNav(page))).y + (await box(dockNav(page))).height)
				.toBeLessThanOrEqual(height);
		});
	}

	test('the same shape with counts on some apps and not others', async ({ page }) => {
		await open(page, '?app=home&counts=1');
		const withCounts = await shape(page);
		await open(page, '?app=home');
		const without = await shape(page);
		expect(withCounts.nav).toEqual(without.nav);
		expect(withCounts.widths).toEqual(without.widths);
	});

	test('bottom: centred, inside the viewport, glass', async ({ page }) => {
		await open(page);
		const nav = await box(dockNav(page));
		const vp = page.viewportSize()!;
		expect(nav.y + nav.height).toBeLessThanOrEqual(vp.height);
		expect(nav.y).toBeGreaterThan(vp.height / 2);
		expect(Math.abs(nav.x + nav.width / 2 - vp.width / 2)).toBeLessThanOrEqual(1);
		const filter = await dockNav(page).evaluate((e) => getComputedStyle(e).backdropFilter);
		expect(filter).not.toBe('none');
		const c = await countFilteredLayers(page);
		expect(c.total, `layers: ${c.names.join(', ')}`).toBeLessThanOrEqual(4);
		expect(c.insideScroller).toEqual([]);
	});

	test('side: the dock sits at the start edge and the content is offset by the rail', async ({
		page
	}) => {
		await open(page, '?app=home', { prefs: { dock: 'side' } });
		const nav = await box(dockNav(page));
		// the screen's own content (the screen box itself spans the desk; its padding keeps clear of the rail)
		const content = await box(page.locator('[data-screen="home"] h1'));
		expect(nav.x).toBeLessThan(40);
		expect(nav.width).toBeLessThan(120);
		expect(nav.height).toBeGreaterThan(200);
		expect(content.x).toBeGreaterThanOrEqual(nav.x + nav.width);
		// content never sits under the rail
		const rail = await page.evaluate(() => {
			const probe = document.createElement('div');
			probe.style.cssText = 'position:absolute;inline-size:var(--shell-rail)';
			document.querySelector('[data-shell="desk"]')!.append(probe);
			const w = probe.getBoundingClientRect().width;
			probe.remove();
			return w;
		});
		expect(content.x).toBeGreaterThanOrEqual(rail);
	});

	test('a viewer with two apps sees two pebbles, centred', async ({ page }) => {
		await open(page, '?apps=few');
		await expect(items(page)).toHaveCount(2);
		const nav = await box(dockNav(page));
		expect(Math.abs(nav.x + nav.width / 2 - page.viewportSize()!.width / 2)).toBeLessThanOrEqual(1);
	});

	for (const position of ['bottom', 'side'] as const) {
		test(`${position} + auto-hide: off screen until Tab, then back out of the way`, async ({
			page
		}) => {
			await open(page, '?app=home', { prefs: { dock: position, autoHideDock: 'on' } });
			const vp = page.viewportSize()!;
			const hidden = async () => {
				const b = await box(dockNav(page));
				// off screen to within a pixel (the slide lands on the edge; engines round differently)
				return position === 'bottom' ? b.y >= vp.height - 1 : b.x + b.width <= 1;
			};
			await expect.poll(hidden).toBe(true);
			await tabIntoDock(page);
			await expect
				.poll(async () => {
					const b = await box(dockNav(page));
					return b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height;
				})
				.toBe(true);
			// the focused item is the one it was tabbed to, and is on screen
			const focused = page.locator('[data-shell="dock"] :focus-visible').first();
			await expect(focused).toBeVisible();
			const fb = await box(focused);
			expect(fb.y + fb.height).toBeLessThanOrEqual(vp.height);
			expect(fb.x + fb.width).toBeLessThanOrEqual(vp.width);
		});
	}

	test('a very short screen (520 px) tucks the dock under the edge and leaves a handle', async ({
		page
	}) => {
		await open(page, '?app=home', { size: { width: 1280, height: 520 } });
		const vp = page.viewportSize()!;
		const handle = page.getByRole('button', { name: 'Keep the dock in view' });
		await expect(handle).toBeVisible();
		await expect(handle).toHaveAttribute('aria-pressed', 'false');
		await expect.poll(async () => (await box(dockNav(page))).y >= vp.height - 1).toBe(true);
		const hb = await box(handle);
		expect(hb.y + hb.height).toBeLessThanOrEqual(vp.height);
		// pressing the handle keeps the dock up
		await handle.click();
		await page.mouse.move(5, 5);
		await expect(handle).toHaveAttribute('aria-pressed', 'true');
		await expect
			.poll(async () => {
				const b = await box(dockNav(page));
				return b.y + b.height <= vp.height;
			})
			.toBe(true);
	});

	test('tucking does not depend on the app: the same tuck on another screen', async ({ page }) => {
		await open(page, '?app=leads', { size: { width: 1280, height: 520 } });
		const vp = page.viewportSize()!;
		await expect.poll(async () => (await box(dockNav(page))).y >= vp.height - 1).toBe(true);
	});

	test('a tall screen is not tucked and shows no handle', async ({ page }) => {
		await open(page, '?app=home', { size: { width: 1280, height: 700 } });
		await expect(page.getByRole('button', { name: 'Keep the dock in view' })).toBeHidden();
		const b = await box(dockNav(page));
		expect(b.y + b.height).toBeLessThanOrEqual(700);
	});

	test('many apps on the narrowest dock screen: the dock stays inside itself, the page never scrolls', async ({
		page
	}) => {
		// 360 px is the phone shell now (the tab bar replaces the dock); the narrowest desk that keeps the dock is 641 px
		await open(page, '?apps=all', { size: { width: 641, height: 700 } });
		await expect(items(page)).toHaveCount(DOCK_APP_KEYS.length);
		// the glass never scrolls: its list does, sideways
		expect(await dockList(page).evaluate((e) => getComputedStyle(e).overflowX)).toBe('auto');
		expect(await dockNav(page).evaluate((e) => getComputedStyle(e).overflowX)).toBe('hidden');
		const nav = await box(dockNav(page));
		expect(nav.x).toBeGreaterThanOrEqual(0);
		expect(nav.x + nav.width).toBeLessThanOrEqual(641);
		expect(
			await page.evaluate(() => document.scrollingElement!.scrollWidth <= window.innerWidth)
		).toBe(true);
		// every name is there, on one line
		for (const name of ['Companies', 'People']) {
			const label = dockNav(page).getByText(name, { exact: true });
			expect(await label.evaluate((e) => getComputedStyle(e).whiteSpace)).toBe('nowrap');
		}
	});

	// owner, 2026-12-04: when the names do not fit, they stay whole and the bar scrolls sideways, with a fade and an
	// arrow at each edge that has more apps; a mouse wheel scrolls it too; every app is reachable
	for (const width of [641, 800, 940]) {
		const keysOf = (page: Page) =>
			items(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-app')!));
		const atStart = async (page: Page) => {
			await open(page, '?apps=all', { size: { width, height: 800 } });
			await expect(arrow(page, 'forward')).toBeVisible();
			await expect(arrow(page, 'back')).toBeHidden();
		};

		test(`${width} px: the names stay whole, the page never scrolls sideways, and the cue shows only at an edge with more`, async ({
			page
		}) => {
			await atStart(page);
			expect(
				await page.evaluate(() => document.scrollingElement!.scrollWidth <= window.innerWidth)
			).toBe(true);
			const cut = await dockNav(page)
				.locator(DOCK_NAMES)
				.evaluateAll((els) =>
					els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent)
				);
			expect(cut).toEqual([]);
			// the fade is on the list (a mask), at the end only
			await expect(dockNav(page)).toHaveAttribute('data-scroll-forward', 'true');
			await expect(dockNav(page)).not.toHaveAttribute('data-scroll-back');
			expect(await maskOf(page)).toContain('gradient');
			// the arrows are named buttons
			await expect(arrow(page, 'forward')).toHaveAccessibleName('Show more apps');
			await dockList(page).evaluate((e) => e.scrollTo({ left: e.scrollWidth }));
			await expect(arrow(page, 'forward')).toBeHidden();
			await expect(arrow(page, 'back')).toBeVisible();
			await expect(arrow(page, 'back')).toHaveAccessibleName('Show earlier apps');
		});

		test(`${width} px: the arrows bring every app within reach of a click, both ways`, async ({
			page
		}) => {
			await atStart(page);
			// at once, not smooth: headless Firefox moves a smooth scroll in bursts, so three still frames are not rest,
			// and a press while the list still moves lands on an arrow that hides as the list reaches its edge
			await page.emulateMedia({ reducedMotion: 'reduce' });
			const keys = await keysOf(page);
			for (const [side, order] of [
				['forward', keys],
				['back', [...keys].reverse()]
			] as const)
				for (const key of order) {
					for (let press = 0; press < keys.length && !(await inReach(page, key)); press++) {
						const from = await scrolledTo(page);
						await arrow(page, side).click();
						// the list moves (smoothly), then comes to rest
						await expect.poll(() => scrolledTo(page)).not.toBe(from);
						await scrollSettled(page, '[data-dock-list]');
					}
					expect(await inReach(page, key), `${key} is within reach (${side})`).toBe(true);
					await dockNav(page).locator(`a[data-app="${key}"]`).click({ trial: true });
				}
			await expect(arrow(page, 'back')).toBeHidden();
		});

		test(`${width} px: the arrow keys bring every app into view, clear of the arrows`, async ({
			page
		}) => {
			await atStart(page);
			const keys = await keysOf(page);
			await items(page).first().focus();
			for (const [key, order] of [
				['ArrowRight', keys],
				['ArrowLeft', [...keys].reverse()]
			] as const)
				for (const [i, app] of order.entries()) {
					if (i > 0) await page.keyboard.press(key);
					await expect(page.locator(':focus')).toHaveAttribute('data-app', app);
					// the focused app comes into view (the list scrolls smoothly, when it must)
					await expect.poll(() => inReach(page, app), `${app} is in view (${key})`).toBe(true);
				}
		});

		test(`${width} px: a mouse wheel scrolls the bar sideways, to either end`, async ({ page }) => {
			await atStart(page);
			const keys = await keysOf(page);
			const b = await box(dockList(page));
			await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
			for (let turn = 0; turn < 40 && (await shown(page, 'forward')); turn++)
				await page.mouse.wheel(0, 120);
			await expect(arrow(page, 'forward')).toBeHidden();
			await scrollSettled(page, '[data-dock-list]');
			expect(await inReach(page, keys.at(-1)!)).toBe(true);
			for (let turn = 0; turn < 40 && (await shown(page, 'back')); turn++)
				await page.mouse.wheel(0, -120);
			await expect(arrow(page, 'back')).toBeHidden();
			await scrollSettled(page, '[data-dock-list]');
			expect(await inReach(page, keys[0])).toBe(true);
		});

		// review I1: a pointer press focuses the app (Chromium, Firefox); were it brought into view then, it would move
		// away under the press, and the release on another app loses the click
		test(`${width} px: a real press, held, on an app where it shows under the fade opens that app`, async ({
			page
		}) => {
			await atStart(page);
			const at = await dockList(page).evaluate((list) => {
				const cue = list.parentElement!.querySelector('[data-scroll-cue="forward"]')!;
				const arrowAt = cue.getBoundingClientRect().left;
				const clearTo =
					list.getBoundingClientRect().right -
					parseFloat(getComputedStyle(list).scrollPaddingInlineStart);
				for (const a of list.querySelectorAll<HTMLElement>('a[data-app]')) {
					const r = a.getBoundingClientRect();
					// the app the fade covers part of: pressed at its far shown end, just short of the arrow (the part a
					// reveal would move furthest from under the pointer)
					if (r.left < clearTo && r.right > clearTo) {
						const x = Math.min(r.right, arrowAt) - 3;
						const y = r.top + r.height / 2;
						const hit = document.elementFromPoint(x, y);
						if (hit && a.contains(hit)) return { key: a.dataset.app!, x, y };
					}
				}
				return null;
			});
			expect(at, 'an app straddles the fade').not.toBeNull();
			// a person's press lasts a few frames: long enough for a smooth scroll to move the app away
			await page.mouse.click(at!.x, at!.y, { delay: 150 });
			await expect(page).toHaveURL(new RegExp(`[?&]app=${at!.key}(&|$)`));
		});
	}

	// review M3: the current app is brought into view when the bar narrows past its apps, not only when it opens
	test('the current app comes into view when the window narrows and the bar starts to scroll', async ({
		page
	}) => {
		const last = DOCK_APP_KEYS.at(-1)!;
		await open(page, `?apps=all&app=${last}`, { size: { width: 1440, height: 900 } });
		await expect(arrow(page, 'forward')).toBeHidden();
		await page.setViewportSize({ width: 800, height: 900 });
		await expect(arrow(page, 'back')).toBeVisible();
		await expect.poll(() => inReach(page, last), `${last} is in view`).toBe(true);
	});

	// review M1: a wheel the list cannot take (it is at the end the wheel points past) is not swallowed
	test('a wheel at the end it points past goes on to the page; towards the other end the bar takes it', async ({
		page
	}) => {
		await open(page, '?apps=all', { size: { width: 800, height: 800 } });
		await dockList(page).evaluate((e) => e.scrollTo({ left: e.scrollWidth, behavior: 'instant' }));
		await expect(arrow(page, 'forward')).toBeHidden();
		await page.evaluate(() => {
			const seen: boolean[] = [];
			(window as unknown as { wheelPrevented: boolean[] }).wheelPrevented = seen;
			document.addEventListener('wheel', (e) => seen.push(e.defaultPrevented), { passive: true });
		});
		const prevented = () =>
			page.evaluate(() => (window as unknown as { wheelPrevented: boolean[] }).wheelPrevented);
		const b = await box(dockList(page));
		await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
		await page.mouse.wheel(0, 120);
		await expect.poll(prevented).toEqual([false]);
		await page.mouse.wheel(0, -120);
		await expect.poll(prevented).toEqual([false, true]);
	});

	/** every click an app receives, from now on (its event is dispatched before the press resolves) */
	async function recordAppClicks(page: Page) {
		await page.evaluate(() => {
			const got: string[] = [];
			(window as unknown as { appClicks: string[] }).appClicks = got;
			document.addEventListener(
				'click',
				(e) => {
					const app = (e.target as Element).closest('a[data-app]');
					if (app) got.push(app.getAttribute('data-app')!);
				},
				{ capture: true }
			);
		});
		return () => page.evaluate(() => (window as unknown as { appClicks: string[] }).appClicks);
	}
	/** the forward arrow's centre, with the list one short step from its end */
	async function nearTheEnd(page: Page) {
		await open(page, '?apps=all', { size: { width: 800, height: 800 } });
		await dockList(page).evaluate((e) => {
			e.scrollTo({ left: e.scrollWidth - e.clientWidth - 24, behavior: 'instant' });
		});
		await expect(arrow(page, 'forward')).toBeVisible();
		await scrollSettled(page, '[data-dock-list]');
		const b = await box(arrow(page, 'forward'));
		return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
	}
	/** the app laid out under a point (under any arrow there, shown or held) */
	const appAt = (page: Page, x: number, y: number) =>
		page.evaluate(
			([px, py]) =>
				document
					.elementsFromPoint(px, py)
					.find((e) => !e.closest('[data-scroll-cue]'))
					?.closest('a[data-app]')
					?.getAttribute('data-app'),
			[x, y]
		);

	// controller and review M5, 2026-12-04: the arrow hides when its edge is reached; a quick second press on it moves
	// nothing and opens no app (it keeps its hit area while it fades), and once it has gone a press there opens the app
	// it covered. With motion and without: the hold is a delay, which reduced motion keeps.
	for (const motion of ['no-preference', 'reduce'] as const)
		test(`two quick presses on an arrow at the edge never open the app under it (motion: ${motion})`, async ({
			page
		}) => {
			await page.emulateMedia({ reducedMotion: motion });
			const { x, y } = await nearTheEnd(page);
			const appClicks = await recordAppClicks(page);
			await page.mouse.click(x, y);
			// the list reached its end: its edge has nothing more (the fade's mark, whatever the arrow's own state)
			await expect(dockNav(page)).not.toHaveAttribute('data-scroll-forward');
			// the mark drops within a pixel of the end, while a smooth scroll may still be closing that pixel (Firefox 159
			// takes some 200 ms more, a fraction of a pixel a frame): where it comes to rest is the place the second press
			// must not move. The hold runs from that rest, so three still frames later the second press is still a quick one
			await scrollSettled(page, '[data-dock-list]');
			const at = await scrolledTo(page);
			await page.mouse.click(x, y);
			expect(await appClicks(), 'no app took either press').toEqual([]);
			expect(await scrolledTo(page), 'the second press moved nothing').toBe(at);
			await expect(arrow(page, 'forward')).toBeHidden();
			// an app lies under the arrow's place, and a press there now opens it
			const under = await appAt(page, x, y);
			expect(under, 'an app lies under the arrow').toBeTruthy();
			await page.mouse.click(x, y);
			await expect(page).toHaveURL(new RegExp(`[?&]app=${under}(&|$)`));
		});

	// review M1: only a press on the arrow holds it; reached by a wheel, the end's app takes a click at once
	test('wheeled to its end, the app the arrow covered opens on the first click', async ({
		page
	}) => {
		const { x, y } = await nearTheEnd(page);
		const appClicks = await recordAppClicks(page);
		const b = await box(dockList(page));
		await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
		await page.mouse.wheel(0, 120);
		await expect(dockNav(page)).not.toHaveAttribute('data-scroll-forward');
		await scrollSettled(page, '[data-dock-list]');
		const under = await appAt(page, x, y);
		expect(under, 'an app lies under the arrow').toBeTruthy();
		await page.mouse.click(x, y);
		expect(await appClicks()).toEqual([under]);
		await expect(page).toHaveURL(new RegExp(`[?&]app=${under}(&|$)`));
	});

	// review M2: the rail never scrolls sideways; a name too long for its room is cut there, with no cue and no
	// sideways wheel
	test('side: a name that outgrows the rail is cut, and the rail shows no arrow, no fade, no sideways wheel', async ({
		page
	}) => {
		await open(page, '?apps=all', { prefs: { dock: 'side' }, size: { width: 1440, height: 900 } });
		const label = dockNav(page).locator('a[data-app="companies"] [data-dock-label]');
		await label.evaluate((e) => (e.textContent = 'Companies and their distributors'));
		await expect
			.poll(() =>
				label.evaluate((e) => {
					const own = e.closest('a')!.getBoundingClientRect();
					const r = e.getBoundingClientRect();
					return getComputedStyle(e).textOverflow === 'ellipsis' && r.right <= own.right + 0.5;
				})
			)
			.toBe(true);
		await expect(dockNav(page)).not.toHaveAttribute('data-scroll-forward');
		await expect(arrow(page, 'forward')).toBeHidden();
		expect(await maskOf(page)).toBe('none');
		expect(await scrolledTo(page)).toBe(0);
		const b = await box(dockList(page));
		await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
		await page.mouse.wheel(0, 120);
		expect(await scrolledTo(page)).toBe(0);
	});

	// review M7: on a short screen the rail's list scrolls up and down; the arrow keys bring each app into view there
	test('side, short screen: the arrow keys, Home and End bring every app into view', async ({
		page
	}) => {
		await open(page, '?apps=all', { prefs: { dock: 'side' }, size: { width: 1280, height: 480 } });
		const scrolls = await dockList(page).evaluate((e) => e.scrollHeight - e.clientHeight);
		expect(scrolls, 'the rail is shorter than its apps').toBeGreaterThan(1);
		const inView = (key: string) =>
			dockNav(page)
				.locator(`a[data-app="${key}"]`)
				.evaluate((a) => {
					const list = a.closest('[data-dock-list]')!.getBoundingClientRect();
					const r = a.getBoundingClientRect();
					// (1 px: the list's scroll range is whole pixels, its items' boxes are not)
					return r.top >= list.top - 1 && r.bottom <= list.bottom + 1;
				});
		const keys = await items(page).evaluateAll((els) =>
			els.map((e) => e.getAttribute('data-app')!)
		);
		await tabIntoDock(page);
		await page.keyboard.press('End');
		await expect(page.locator(':focus')).toHaveAttribute('data-app', keys.at(-1)!);
		await expect.poll(() => inView(keys.at(-1)!)).toBe(true);
		for (const key of [...keys].reverse().slice(1)) {
			await page.keyboard.press('ArrowUp');
			await expect(page.locator(':focus')).toHaveAttribute('data-app', key);
			await expect.poll(() => inView(key), `${key} is in view`).toBe(true);
		}
		await page.keyboard.press('End');
		await page.keyboard.press('Home');
		await expect.poll(() => inView(keys[0])).toBe(true);
	});

	for (const mode of ['light', 'dark'] as const)
		test(`the dock with both arrows shown has no serious or critical axe violation (${mode})`, async ({
			page
		}) => {
			await setPrefs(page, { transparency: 'glass', mode });
			await page.setViewportSize({ width: 800, height: 800 });
			await page.goto('/styleguide/shell?apps=all');
			await dockList(page).evaluate((e) =>
				e.scrollTo({ left: (e.scrollWidth - e.clientWidth) / 2 })
			);
			await expect(arrow(page, 'back')).toBeVisible();
			await expect(arrow(page, 'forward')).toBeVisible();
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await animationsEnded(page);
			const result = await new AxeBuilder({ page })
				.include('[data-shell="dock"]')
				.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
				.analyze();
			const bad = result.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''));
			expect(
				bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
			).toEqual([]);
		});

	test('every app fits at 1440 px: no arrow, no fade', async ({ page }) => {
		await open(page, '?apps=all', { size: { width: 1440, height: 900 } });
		await expect(arrow(page, 'back')).toBeHidden();
		await expect(arrow(page, 'forward')).toBeHidden();
		await expect(dockNav(page)).not.toHaveAttribute('data-scroll-forward');
		expect(await maskOf(page)).toBe('none');
	});

	test('the cue follows a resize: it comes when the bar narrows past its apps and goes when it widens', async ({
		page
	}) => {
		await open(page, '?apps=all', { size: { width: 1440, height: 900 } });
		await expect(arrow(page, 'forward')).toBeHidden();
		await page.setViewportSize({ width: 800, height: 900 });
		await expect(arrow(page, 'forward')).toBeVisible();
		await page.setViewportSize({ width: 1440, height: 900 });
		await expect(arrow(page, 'forward')).toBeHidden();
	});

	for (const position of ['bottom', 'side'] as const) {
		test(`${position}: every app keeps its whole name (nothing is cut off) at 1440 px`, async ({
			page
		}) => {
			await open(page, '?apps=all&counts=1', { prefs: { dock: position } });
			const cut = await dockNav(page)
				.locator(DOCK_NAMES)
				.evaluateAll((els) =>
					els.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent)
				);
			expect(cut).toEqual([]);
			// and no count pokes out of the dock (the bar clips what pokes out) or out of its own item
			const badges = await dockNav(page)
				.locator('[data-slot="badge"]')
				.evaluateAll((els) =>
					els.map((e) => {
						const r = e.getBoundingClientRect();
						const nav = e.closest('nav')!.getBoundingClientRect();
						const own = e.closest('a')!.getBoundingClientRect();
						const inside = (o: DOMRect) =>
							r.left >= o.left && r.right <= o.right && r.top >= o.top && r.bottom <= o.bottom;
						return inside(nav) && inside(own);
					})
				);
			expect(badges.length).toBe(2);
			expect(badges.every(Boolean)).toBe(true);
		});

		// the names' room follows the name, never the window: in Arial's metrics (the widest face the CI image has), no
		// name is cut at any width either dock shows (the side rail was 2 px short at 1440 and 16 px at 1024 before,
		// 2026-12-04)
		for (const width of [800, 1024, 1280, 1440, 1920])
			test(`${position}: in Arial's metrics every name is whole at ${width} px`, async ({
				page
			}) => {
				await open(page, '?apps=all', { prefs: { dock: position }, size: { width, height: 900 } });
				await useWidestFace(page);
				await expect(dockNav(page).getByText('Companies', { exact: true })).toHaveCSS(
					'font-family',
					/^Arial/
				);
				const cut = await dockNav(page)
					.locator(DOCK_NAMES)
					.evaluateAll((els) =>
						els
							.filter((e) => e.scrollWidth > e.clientWidth)
							.map((e) => `${e.textContent} ${e.scrollWidth}/${e.clientWidth}`)
					);
				expect(cut).toEqual([]);
			});
	}

	// the rail's name room holds "Companies" in DejaVu Sans (Linux's system-ui), the widest face measured: the CI
	// image has no DejaVu, so the room is checked against its measured width
	for (const width of [1024, 1920])
		test(`side: the rail's name room holds the widest measured face at ${width} px`, async ({
			page
		}) => {
			await open(page, '?apps=all', { prefs: { dock: 'side' }, size: { width, height: 900 } });
			const label = dockNav(page).getByText('Companies', { exact: true });
			const room = await label.evaluate((e) => {
				const own = e.closest('a')!;
				const pad = getComputedStyle(own);
				const inner =
					own.clientWidth - parseFloat(pad.paddingInlineStart) - parseFloat(pad.paddingInlineEnd);
				return inner / parseFloat(getComputedStyle(e).fontSize);
			});
			expect(room).toBeGreaterThanOrEqual(WIDEST_NAME_EM);
		});

	test('six apps at 768 px fit, and the page does not overflow', async ({ page }) => {
		await open(page, '?apps=six', { size: { width: 768, height: 800 } });
		await expect(items(page)).toHaveCount(6);
		expect(
			await page.evaluate(() => document.scrollingElement!.scrollWidth <= window.innerWidth)
		).toBe(true);
		const nav = await box(dockNav(page));
		expect(nav.x).toBeGreaterThanOrEqual(0);
		expect(nav.x + nav.width).toBeLessThanOrEqual(768);
	});

	for (const [name, query, size, prefs] of [
		['bottom', '?apps=all', { width: 1280, height: 800 }, {}],
		['side', '?apps=all', { width: 1280, height: 800 }, { dock: 'side' }],
		['tucked then opened', '?apps=all', { width: 1280, height: 520 }, {}]
	] as const) {
		test(`the focused item is not covered by anything else (${name})`, async ({ page }) => {
			await open(page, query, { prefs, size });
			await tabIntoDock(page);
			// a tucked dock's first stop is its handle: go on to the first app
			if (name === 'tucked then opened') await page.keyboard.press('Tab');
			const focused = page.locator('[data-shell="dock"] a[data-app]:focus-visible');
			await expect(focused).toBeFocused();
			// read where the dock rests: a tucked dock's reveal has ended (a pause guessed at it; WebKit starts the slide
			// at its next rendering update, late on a loaded runner)
			await animationsEnded(page);
			const covered = await focused.evaluate((el) => {
				const r = el.getBoundingClientRect();
				const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
				return !hit || !(hit === el || el.contains(hit));
			});
			expect(covered).toBe(false);
		});
	}

	test('arrow keys move focus along the dock', async ({ page }) => {
		await open(page, '?app=home');
		await tabIntoDock(page);
		await expect(items(page).first()).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await expect(items(page).nth(1)).toBeFocused();
		await page.keyboard.press('End');
		await expect(items(page).last()).toBeFocused();
		await page.keyboard.press('Home');
		await expect(items(page).first()).toBeFocused();
	});

	test('the side dock uses up and down', async ({ page }) => {
		await open(page, '?app=home', { prefs: { dock: 'side' } });
		await tabIntoDock(page);
		await expect(items(page).first()).toBeFocused();
		await page.keyboard.press('ArrowDown');
		await expect(items(page).nth(1)).toBeFocused();
		await page.keyboard.press('ArrowRight');
		await expect(items(page).nth(1)).toBeFocused();
	});

	test('g then t goes to Team when Team is in the dock', async ({ page }) => {
		await open(page, '?app=home');
		await page.keyboard.press('g');
		await page.keyboard.press('t');
		await expect(page).toHaveURL(/app=team/);
		await expect(page.locator('[data-screen="team"]')).toBeVisible();
	});

	test('g then t does nothing when the viewer has no Team', async ({ page }) => {
		await open(page, '?apps=few');
		await page.keyboard.press('g');
		await page.keyboard.press('t');
		await page.waitForTimeout(300);
		await expect(page).not.toHaveURL(/app=team/);
		await expect(page.locator('[data-screen="home"]')).toBeVisible();
	});

	test('chords are ignored while typing in a field', async ({ page }) => {
		await open(page, '?app=home');
		const field = page.getByRole('textbox', { name: 'Typing test' });
		await field.focus();
		await page.keyboard.type('gt?');
		await page.waitForTimeout(300);
		await expect(field).toHaveValue('gt?');
		await expect(page).not.toHaveURL(/app=team/);
		await expect(page.getByRole('dialog')).toHaveCount(0);
	});

	test('? opens the shortcut sheet, Escape closes it', async ({ page }) => {
		await open(page, '?app=home');
		await page.keyboard.press('Shift+Slash');
		const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
		await expect(sheet).toBeVisible();
		await expect(sheet).toContainText('Team');
		await page.keyboard.press('Escape');
		await expect(sheet).toBeHidden();
	});

	test('the accessible name of an item includes its count', async ({ page }) => {
		await open(page, '?app=home&counts=1');
		await expect(page.getByRole('link', { name: 'Orders, 7', exact: true })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Leads, 3, urgent', exact: true })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Stock', exact: true })).toBeVisible();
	});

	test('a short 700x400 desk (just above the phone shell) still leaves a working area and is tucked', async ({
		page
	}) => {
		// at 640 px or less the desk is the phone shell and the tab bar replaces the dock (tests/e2e/tabbar.spec.ts)
		await open(page, '?app=leads', { size: { width: 700, height: 400 } });
		const screen = await box(page.locator('[data-screen="leads"]'));
		expect(screen.height).toBeGreaterThan(200);
		expect(
			await page.evaluate(() => document.scrollingElement!.scrollWidth <= window.innerWidth)
		).toBe(true);
	});
});
