import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './helpers/test';
import { registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { leads, opaque, overlay, paint, setPrefs } from './helpers/materials';

/**
 * Every condition under which glass must degrade to an opaque surface (plan section 4, G9), asserted on COMPUTED styles
 * of the built app (the CDP media-emulation tests run in Chromium only; the touch ones skip Firefox, which has no isMobile). The default preference is Glass in every test: the setting
 * under test must override it.
 *
 *   1  prefers-reduced-transparency: reduce  topbar, an open dialog and the dock: no backdrop filter, alpha 1
 *   2  prefers-contrast: more                as 1, and the dialog's box-shadow carries the `--input` colour (the 3:1 edge)
 *   3  forced-colors: active                 the dialog has a 1px solid border and an opaque background
 *   4  print                                 no backdrop filter
 *   5  hasTouch + isMobile                   an open sheet has no filter, the topbar blurs 12px
 *   6  prefers-reduced-motion: reduce        opening a dialog leaves no running animation
 *
 * Then axe (WCAG 2.2 AA, no serious or critical findings), light and dark, Glass and Solid, on: /home (at rest, with
 * Look and feel open, with the command palette open), /settings/users (at rest, with Look and feel open) and /leads
 * WITH ROWS (at rest, with the command palette open). Axe does not run under forced colours (the colours are the user
 * agent's): case 3 asserts the computed border and fill instead.
 */

const inputColour = (page: Page) =>
	page.evaluate(() => {
		const probe = document.createElement('i');
		probe.style.color = 'var(--input)';
		document.body.appendChild(probe);
		const c = getComputedStyle(probe).color;
		probe.remove();
		return c;
	});

async function setFeature(page: Page, name: string, value: string) {
	const cdp = await page.context().newCDPSession(page);
	await cdp.send('Emulation.setEmulatedMedia', { features: [{ name, value }] });
}

const SHELL = {
	topbar: '[data-shell="topbar"]',
	dock: '[data-shell="dock"] nav'
};

/** The computed value of the system colour `Highlight` in this page (under forced colours). */
async function highlight(page: Page): Promise<string> {
	return page.evaluate(() => {
		const probe = document.body.appendChild(document.createElement('span'));
		probe.style.backgroundColor = 'Highlight';
		const value = getComputedStyle(probe).backgroundColor;
		probe.remove();
		return value;
	});
}

test.describe('glass degrades to opaque', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('1. prefers-reduced-transparency: topbar, dialog and dock are opaque', async ({
		page,
		browserName
	}) => {
		test.skip(browserName !== 'chromium', 'CDP media emulation exists in Chromium only');
		await leads(page, {});
		await setFeature(page, 'prefers-reduced-transparency', 'reduce');
		for (const [name, sel] of Object.entries(SHELL)) opaque(await paint(page.locator(sel)), name);
		opaque(await paint(await overlay(page, 'dialog')), 'dialog');
	});

	test('2. prefers-contrast: more is opaque too, and the dialog edge is the 3:1 --input colour', async ({
		page,
		browserName
	}) => {
		test.skip(browserName !== 'chromium', 'CDP media emulation exists in Chromium only');
		await leads(page, {});
		await setFeature(page, 'prefers-contrast', 'more');
		for (const [name, sel] of Object.entries(SHELL)) opaque(await paint(page.locator(sel)), name);
		const dialog = await overlay(page, 'dialog');
		opaque(await paint(dialog), 'dialog');
		const shadow = await dialog.evaluate((el) => getComputedStyle(el).boxShadow);
		expect(shadow).toContain(await inputColour(page));
	});

	test('3. forced colours: the dialog has a 1px solid border and an opaque background', async ({
		page
	}) => {
		await leads(page, {});
		await page.emulateMedia({ forcedColors: 'active' });
		const dialog = await overlay(page, 'dialog');
		opaque(await paint(dialog), 'dialog');
		const border = await dialog.evaluate((el) => {
			const cs = getComputedStyle(el);
			return `${cs.borderTopWidth} ${cs.borderTopStyle}`;
		});
		expect(border).toBe('1px solid');
	});

	/**
	 * Under forced colours the trough's fill and shadow are flattened and every border is one system colour, so the
	 * CURRENT app has to be told apart by something that survives: an inset `Highlight` outline (current-cue.ts).
	 * Asserted against a non-current item, so it fails the moment the rule is gone.
	 */
	const currentCue = (el: Element) => {
		const cs = getComputedStyle(el);
		const r = el.getBoundingClientRect();
		return {
			style: cs.outlineStyle,
			width: parseFloat(cs.outlineWidth),
			colour: cs.outlineColor,
			size: `${r.width}x${r.height}`
		};
	};

	test('3b. forced colours: the current dock app is told apart by a Highlight outline that the other apps do not have', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await leads(page, {});
		await page.emulateMedia({ forcedColors: 'active' });
		const items = page.locator('[data-shell="dock"] a[data-app]');
		const active = page.locator('[data-shell="dock"] a[aria-current="page"]');
		await expect(active).toHaveCount(1);
		const other = items.filter({ hasNot: page.locator('[aria-current="page"]') }).first();
		const cue = await active.evaluate(currentCue);
		const rest = await other.evaluate(currentCue);
		expect(cue.style).toBe('solid');
		expect(cue.width).toBeGreaterThanOrEqual(2);
		expect(cue.colour, 'the cue is Highlight').toBe(await highlight(page));
		expect(rest.style, 'a non-current app has no outline').toBe('none');
		// the item does not change size to show it: the dock keeps one shape
		expect(cue.size).toBe(rest.size);
	});

	test.describe('on a phone', () => {
		test.skip(({ browserName }) => browserName === 'firefox', 'Firefox has no isMobile option');
		test('3d. forced colours: the current tab (and More, while it holds the current app) wears the Highlight outline', async ({
			browser
		}) => {
			const context = await browser.newContext({
				viewport: { width: 390, height: 844 },
				hasTouch: true,
				isMobile: true,
				forcedColors: 'active'
			});
			const page = await context.newPage();
			await leads(page, {});
			await page.setViewportSize({ width: 390, height: 844 });
			const bar = page.locator('[data-shell="tabbar"]');
			const active = bar.locator('a[aria-current="page"]');
			await expect(active).toHaveCount(1);
			const other = bar.locator('a[data-app]:not([aria-current])').first();
			const cue = await active.evaluate(currentCue);
			const rest = await other.evaluate(currentCue);
			expect(cue.style).toBe('solid');
			expect(cue.width).toBeGreaterThanOrEqual(2);
			expect(cue.colour).toBe(await highlight(page));
			expect(rest.style).toBe('none');
			await context.close();
		});
	});

	test('3c. forced colours: the dock bar and the top bar are drawn with a CanvasText edge', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await leads(page, {});
		await page.emulateMedia({ forcedColors: 'active' });
		for (const sel of [SHELL.topbar, SHELL.dock]) {
			const edge = await page.locator(sel).evaluate((el) => {
				const cs = getComputedStyle(el);
				return `${cs.borderTopWidth} ${cs.borderTopStyle}`;
			});
			expect(edge, sel).toBe('1px solid');
		}
	});

	test('4. print: no backdrop filter on any surface', async ({ page }) => {
		await leads(page, {});
		await page.emulateMedia({ media: 'print' });
		for (const [name, sel] of Object.entries(SHELL)) {
			const p = await paint(page.locator(sel));
			expect(p.filter, name).toBe('none');
		}
	});

	test('5. touch: an open dialog has no filter and the topbar blurs 12px', async ({
		browser,
		browserName
	}) => {
		test.skip(browserName === 'firefox', 'Firefox has no isMobile context option');
		const context = await browser.newContext({
			viewport: { width: 390, height: 844 },
			hasTouch: true,
			isMobile: true
		});
		const page = await context.newPage();
		await leads(page, {});
		await page.setViewportSize({ width: 390, height: 844 });
		const topbar = await paint(page.locator(SHELL.topbar));
		expect(topbar.filter).toContain('blur(12px)');
		// the phone's account lives in the tab bar's More sheet: its Look and feel is a milk dialog
		await page.getByRole('button', { name: 'More' }).click();
		await page.getByRole('button', { name: 'Look and feel…' }).click();
		const look = page.getByRole('dialog', { name: 'Look and feel' });
		await expect(look).toBeVisible();
		expect((await paint(look)).filter).toBe('none');
		await context.close();
	});

	test('6. reduced motion: opening a dialog leaves no running animation', async ({ page }) => {
		await leads(page, {});
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await overlay(page, 'dialog');
		await page.waitForTimeout(400);
		// Two frames first: under reduced motion every animation and transition lasts 0.01 ms, once (base.css), but an
		// idle WebKit may not tick its timeline for an element it does not repaint, so such a transition (the section
		// nav's labels recolouring as the dialog opens) can still read "running" after the frames (seen 5 of 5 in a
		// webkit run on Windows). What must not exist is motion: any animation longer than that cap, or repeating, is
		// listed by its name and fails; one held at the cap is the reduced-motion rule itself.
		await page.evaluate(
			() =>
				new Promise<void>((done) =>
					requestAnimationFrame(() => requestAnimationFrame(() => done()))
				)
		);
		const moving = await page.evaluate(() =>
			document
				.getAnimations()
				.filter((a) => {
					const t = a.effect?.getComputedTiming();
					return !t || t.iterations === Infinity || Number(t.activeDuration) > 0.01;
				})
				.map((a) =>
					a instanceof CSSAnimation
						? a.animationName
						: a instanceof CSSTransition
							? a.transitionProperty
							: a.id || 'script'
				)
		);
		expect(moving).toEqual([]);
	});
});

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function axeClean(page: Page, label: string) {
	await page.emulateMedia({ reducedMotion: 'reduce' }); // axe reads painted colours: settle every animation first
	await page.waitForTimeout(400);
	const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
	const blocking = results.violations.filter(
		(v) => v.impact === 'serious' || v.impact === 'critical'
	);
	expect(
		blocking.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
		label
	).toEqual([]);
}

/** A tenant admin on `path`, with the empty lists the shell pages ask for. */
async function shell(page: Page, extra: Record<string, string>, path: string) {
	await setPrefs(page, extra);
	await signInAsTier(page, {
		tier: 'tenant-admin',
		permissions: ['tenant.admin', 'identity.users.view', 'identity.roles.view']
	});
	await registerMocks([
		{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
		{ method: 'GET', path: '/api/v1/roles', status: 200, body: { roles: [] } }
	]);
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto(path);
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
}

test.describe('axe on glass and solid, light and dark', () => {
	test.beforeEach(async () => {
		await resetMock();
	});
	// The list with ROWS (`leads()` waits for them; the rebuilt rows carry no stale-lead dot) and the command palette
	// (a combobox naming its listbox): no known finding is pinned any more.
	for (const mode of ['light', 'dark'])
		for (const transparency of ['glass', 'off'])
			test(`/leads with rows: at rest, then the command palette open (${mode}, ${transparency})`, async ({
				page
			}) => {
				await leads(page, { mode, transparency });
				await axeClean(page, `/leads ${mode}/${transparency} at rest`);
				await overlay(page, 'dialog');
				await axeClean(page, `/leads ${mode}/${transparency} command palette`);
			});
	for (const mode of ['light', 'dark'])
		for (const transparency of ['glass', 'off']) {
			test(`/home: at rest, with Look and feel open, then with a dialog open (${mode}, ${transparency})`, async ({
				page
			}) => {
				await shell(page, { mode, transparency }, '/home');
				await axeClean(page, `/home ${mode}/${transparency} at rest`);
				await overlay(page, 'look');
				await axeClean(page, `/home ${mode}/${transparency} look and feel`);
				await page.keyboard.press('Escape');
				await page.waitForTimeout(300);
				await overlay(page, 'dialog');
				await axeClean(page, `/home ${mode}/${transparency} dialog`);
			});
			test(`/settings/users: at rest and with Look and feel open (${mode}, ${transparency})`, async ({
				page
			}) => {
				await shell(page, { mode, transparency }, '/settings/users');
				await axeClean(page, `/settings/users ${mode}/${transparency}`);
				await overlay(page, 'look');
				await axeClean(page, `/settings/users ${mode}/${transparency} look and feel`);
			});
		}
});
