import { expect, test, type Page } from './helpers/test';
import { registerMocks, resetMock } from './helpers/mock';
import { tabBarMore } from './helpers/shell';
import { inboxPage, notice, unreadCount } from './helpers/notification-fixtures';
import { animationsEnded } from './helpers/settle';
import {
	countFilteredLayers,
	hasFixedDescendant,
	leads,
	liveFilteredLayers,
	openLeadEditSheet,
	setPrefs,
	tickBulkRows
} from './helpers/materials';

/**
 * The layer budget (plan section 5), a HARD gate: elements with a computed `backdrop-filter` are counted in each state
 * at two viewports, with transparency Glass.
 *
 *   fine pointer (1280 x 800)   over moving content <= 3 (topbar, dock, one floating overlay; the desktop bulk bar is
 *                               solid clay, not glass);  any state <= 4;  at rest <= 35% of the viewport
 *   coarse pointer (390 x 844)  over moving content <= 2 (topbar, tab bar or bulk bar);  any state <= 4;  panes are opaque
 *
 * The states that drive it (Pebble World; the horizontal layout, the customizer sheet and the sidebar are gone):
 * bottom dock, side dock, the command palette open (glass), the phone's tab bar and the phone with rows selected
 * (the bulk actions take the tab bar's place, on the bar material), plus the desktop bulk bar (solid clay: it adds no
 * layer), the user menu, Look and feel (milk) and an edit sheet on the desktop. The limits did not move.
 *
 * No material has a `position: fixed` descendant (a backdrop filter makes its element the containing block of fixed
 * descendants: everything floating is portalled to <body>, and this pins it). The counts are printed in the test
 * annotations so a regression shows its number.
 *
 * /signin (GD22): the card is glass in every motion setting. Its cost is held at the source: the backdrop is static, and
 * the card is the ONLY filtered layer on the page (1 on a fine pointer, 0 on touch where panes are opaque).
 */

const FINE = { width: 1280, height: 800 };
/** States with a modal pane open (sheet, dialog): their area budget is the overlay one, not the rest one. */
const OVERLAY_STATES = new Set(['lookAndFeel', 'command', 'formSheet']);

async function openLeadsAt(page: Page, coarse: boolean) {
	if (coarse) await page.setViewportSize({ width: 390, height: 844 });
	await leads(page, {});
	if (coarse) await page.setViewportSize({ width: 390, height: 844 });
}

async function note(page: Page, label: string, c: Awaited<ReturnType<typeof countFilteredLayers>>) {
	test.info().annotations.push({
		type: 'layers',
		description: `${label}: total ${c.total}, over scroll ${c.overScroll}, area ${(c.area * 100).toFixed(1)}% [${c.names.join(', ')}]`
	});
	expect(
		await hasFixedDescendant(page),
		`${label}: a material contains a fixed descendant`
	).toEqual([]);
	// the plan's "never filtered" list: nothing filtered inside a scroll container other than the page
	expect(c.insideScroller, `${label}: a filtered layer inside a scroll container`).toEqual([]);
}

const STATES = {
	async rest() {},
	async bulk(page: Page) {
		await tickBulkRows(page);
	},
	async userMenu(page: Page) {
		await page.getByRole('button', { name: 'User menu' }).click();
		await expect(page.locator('[data-slot="dropdown-menu-content"]')).toBeVisible();
	},
	async lookAndFeel(page: Page) {
		await page.getByRole('button', { name: 'User menu' }).click();
		await page.getByRole('menuitem', { name: 'Look and feel…' }).click();
		await expect(page.getByRole('dialog', { name: 'Look and feel' })).toBeVisible();
	},
	/** The bell's inbox: the first openable glass overlay on the bell (one of the three overlay glasses). */
	async inbox(page: Page) {
		await registerMocks([unreadCount(2), inboxPage([notice(1), notice(2)])]);
		await page.getByRole('button', { name: /^Notifications/ }).click();
		await expect(page.getByRole('dialog', { name: 'Notifications' })).toBeVisible();
		await expect(
			page.getByRole('dialog', { name: 'Notifications' }).getByRole('listitem').first()
		).toBeVisible();
	},
	async command(page: Page) {
		await page.keyboard.press('Control+k');
		await expect(page.locator('[data-slot="dialog-content"]')).toBeVisible();
	},
	/**
	 * An edit sheet (the form's Selects are native <select>s, which draw no list of their own; a Combobox popover opened
	 * inside a sheet is opaque by the no-glass-on-glass rule, asserted in materials-computed.spec.ts).
	 */
	async formSheet(page: Page) {
		await openLeadEditSheet(page);
	}
} as const;

test.describe('filtered-layer budget, fine pointer 1280 x 800', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	for (const dock of ['bottom', 'side'] as const)
		test(`at rest, ${dock} dock: topbar + dock, under 35% of the viewport`, async ({ page }) => {
			await leads(page, { dock });
			await page.setViewportSize(FINE);
			await expect(page.locator('html')).toHaveAttribute('data-dock', dock);
			const c = await countFilteredLayers(page);
			await note(page, `rest, ${dock} dock`, c);
			expect(c.total).toBeLessThanOrEqual(4);
			expect(c.overScroll).toBeLessThanOrEqual(3);
			expect(c.area).toBeLessThanOrEqual(0.35);
			expect(c.total).toBeGreaterThanOrEqual(2); // the budget is only meaningful if glass is really on
			expect(c.names).toEqual(expect.arrayContaining(['topbar']));
			// the dock is the second glass layer, and it is the nav bar of the shell
			expect(
				await page
					.locator('[data-shell="dock"] nav')
					.evaluate((el) => getComputedStyle(el).backdropFilter)
			).toContain('blur(');
		});

	for (const [name, fn] of Object.entries(STATES)) {
		if (name === 'rest') continue;
		test(`${name}: at most 4 layers in total, at most 3 over moving content`, async ({ page }) => {
			await leads(page, {});
			await page.setViewportSize(FINE);
			await fn(page);
			await animationsEnded(page);
			const c = await countFilteredLayers(page);
			await note(page, name, c);
			expect(c.total).toBeLessThanOrEqual(4);
			expect(c.overScroll).toBeLessThanOrEqual(3);
			// The 35% area budget is the REST state's (what the page costs while the user scrolls it). With a modal open
			// (an edit sheet is 76% of the viewport) the page behind is dimmed and still, and the
			// modal is the one thing being used, so the explicit budget for an overlay state is: every layer counted
			// (overlaps twice) covers at most 95% of the viewport. A regression to a second full-height pane breaks it.
			if (OVERLAY_STATES.has(name)) expect(c.area).toBeLessThanOrEqual(0.95);
			else expect(c.area).toBeLessThanOrEqual(0.5); // user menu / etc.: rest + one small floating layer
		});
	}

	test('the side dock with rows selected: topbar and rail (the clay bulk bar adds none), within the limits', async ({
		page
	}) => {
		await leads(page, { dock: 'side' });
		await page.setViewportSize(FINE);
		await STATES.bulk(page);
		const c = await countFilteredLayers(page);
		await note(page, 'side dock + bulk bar', c);
		expect(c.overScroll).toBeLessThanOrEqual(3);
		expect(c.total).toBeLessThanOrEqual(4);
	});

	test('the command palette over the side dock: bar, rail and the overlay glass, within the limits', async ({
		page
	}) => {
		await leads(page, { dock: 'side' });
		await page.setViewportSize(FINE);
		await STATES.command(page);
		await animationsEnded(page);
		const c = await countFilteredLayers(page);
		await note(page, 'side dock + command palette', c);
		expect(c.total).toBeLessThanOrEqual(4);
		expect(c.overScroll).toBeLessThanOrEqual(3);
	});
});

test.describe('the bell inbox, fine pointer 1280 x 800', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('one overlay glass at a time: the palette opened over the inbox leaves one', async ({
		page
	}) => {
		await leads(page, {});
		await page.setViewportSize(FINE);
		await STATES.inbox(page);
		await page.keyboard.press('Control+k');
		await expect(page.locator('[data-slot="dialog-content"]')).toBeVisible();
		// the inbox closed under the palette (a web-first wait for its close: WebKit on Linux, painting in software, was
		// still running its exit after a 300 ms pause), and the layers are counted once the motion has ended
		await expect(page.getByRole('dialog', { name: 'Notifications' })).toHaveCount(0);
		await animationsEnded(page);
		const c = await countFilteredLayers(page);
		await note(page, 'inbox then command palette', c);
		// no popover glass is left, only the palette's own (as in the `command` state)
		expect(c.names).not.toContain('popover-content');
		expect(c.total).toBeLessThanOrEqual(4);
		expect(c.overScroll).toBeLessThanOrEqual(3);
	});
});

test.describe('filtered-layer budget, coarse pointer 390 x 844', () => {
	test.skip(
		({ browserName }) => browserName === 'firefox',
		'Firefox has no isMobile context option'
	);
	test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
	test.beforeEach(async () => {
		await resetMock();
	});

	test('phone tabs at rest: the topbar and the tab bar, with the smaller blur', async ({
		page
	}) => {
		await openLeadsAt(page, true);
		const c = await countFilteredLayers(page);
		await note(page, 'touch rest', c);
		expect(c.total).toBeLessThanOrEqual(4);
		expect(c.overScroll).toBeLessThanOrEqual(2);
		expect((await liveFilteredLayers(page)).sort()).toEqual(['tabbar', 'topbar']);
		const blur = await page
			.locator('[data-shell="topbar"]')
			.evaluate((el) => getComputedStyle(el).backdropFilter);
		expect(blur).toContain('blur(12px)');
		expect(
			await page
				.locator('[data-shell="tabbar"]')
				.evaluate((el) => getComputedStyle(el).backdropFilter)
		).toContain('blur(12px)');
	});

	test('phone with rows selected: the bulk bar takes the tab bar place, still two layers', async ({
		page
	}) => {
		await openLeadsAt(page, true);
		await STATES.bulk(page);
		await expect(page.locator('[data-shell="tabbar"][data-occupant="bulk"]')).toBeVisible();
		await animationsEnded(page);
		const c = await countFilteredLayers(page);
		await note(page, 'touch selecting', c);
		expect(c.overScroll).toBeLessThanOrEqual(2);
		expect(c.total).toBeLessThanOrEqual(4);
		expect((await liveFilteredLayers(page)).sort()).toEqual(['tabbar', 'topbar']);
	});

	test('panes are opaque on touch: the inbox adds no layer', async ({ page }) => {
		await openLeadsAt(page, true);
		const rest = await countFilteredLayers(page);
		await STATES.inbox(page);
		await animationsEnded(page);
		const withInbox = await countFilteredLayers(page);
		await note(page, 'touch inbox', withInbox);
		expect(withInbox.total).toBe(rest.total);
		expect(
			await page
				.getByRole('dialog', { name: 'Notifications' })
				.evaluate((el) => getComputedStyle(el).backdropFilter)
		).toBe('none');
	});

	test('panes are opaque on touch: Look and feel and a menu add no layer', async ({ page }) => {
		await openLeadsAt(page, true);
		const rest = await countFilteredLayers(page);
		// the phone's account is in the tab bar's More sheet; its Look and feel is a milk dialog
		await tabBarMore(page).click();
		await page.getByRole('button', { name: 'Look and feel…' }).click();
		await expect(page.getByRole('dialog', { name: 'Look and feel' })).toBeVisible();
		await animationsEnded(page);
		const withDialog = await countFilteredLayers(page);
		await note(page, 'touch look and feel', withDialog);
		expect(withDialog.total).toBe(rest.total);
		expect(
			await page
				.getByRole('dialog', { name: 'Look and feel' })
				.evaluate((el) => getComputedStyle(el).backdropFilter)
		).toBe('none');
		expect(withDialog.total).toBeLessThanOrEqual(4);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog', { name: 'Look and feel' })).toHaveCount(0);
		await animationsEnded(page);
		// New is a menu: milk, no layer
		const newButton = page.getByRole('button', { name: 'New', exact: true });
		if (await newButton.count()) {
			await newButton.tap();
			await expect(page.locator('[data-slot="dropdown-menu-content"]')).toBeVisible();
			await animationsEnded(page);
			const withMenu = await countFilteredLayers(page);
			await note(page, 'touch menu', withMenu);
			expect(withMenu.total).toBe(rest.total);
			expect(
				await page.evaluate(() => {
					const m = document.querySelector('[data-slot="dropdown-menu-content"]');
					return m ? getComputedStyle(m).backdropFilter : 'no menu';
				})
			).toBe('none');
		}
	});
});

test.describe('filtered-layer budget, /signin', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('fine pointer: the Split desk has no filtered layer at all (the sheet is opaque)', async ({
		page
	}) => {
		await page.setViewportSize(FINE);
		await setPrefs(page, { transparency: 'glass' });
		await page.goto('/signin');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const c = await countFilteredLayers(page);
		await note(page, 'signin', c);
		expect(c.total).toBe(0);
		await expect(page.locator('.lk-auth-card')).toHaveCSS('backdrop-filter', 'none');
		expect(c.area).toBeLessThanOrEqual(0.35);
	});

	test('Solid: no filtered layer at all', async ({ page }) => {
		await page.setViewportSize(FINE);
		await setPrefs(page, { transparency: 'off' });
		await page.goto('/signin');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const c = await countFilteredLayers(page);
		await note(page, 'signin solid', c);
		expect(c.total).toBe(0);
	});

	test.describe('touch', () => {
		test.skip(
			({ browserName }) => browserName === 'firefox',
			'Firefox has no isMobile context option'
		);
		test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
		test('the card is opaque on a coarse pointer: no filtered layer', async ({ page }) => {
			await setPrefs(page, { transparency: 'glass' });
			await page.goto('/signin');
			await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
			const c = await countFilteredLayers(page);
			await note(page, 'signin touch', c);
			expect(c.total).toBe(0);
		});
	});
});

test.describe('the plan never-filtered list, on computed styles (fine pointer)', () => {
	test.beforeEach(async () => {
		await resetMock();
	});
	test('the list pane, its sticky header, its rows and inputs carry no backdrop filter', async ({
		page
	}) => {
		await leads(page, {});
		await page.setViewportSize(FINE);
		const filters = await page.evaluate(() => {
			const bf = (el: Element) => getComputedStyle(el).backdropFilter;
			const pick = (sel: string) =>
				[...document.querySelectorAll(sel)].map((e) => `${sel}: ${bf(e)}`);
			return [
				...pick('[data-testid="leads-list"]'),
				...pick('[data-testid="leads-list"] header'),
				...pick('[data-testid="leads-list"] [data-slot="list-row"]'),
				...pick('[data-slot="app-frame"]'),
				...pick('input'),
				...pick('[data-slot="card"]')
			];
		});
		expect(filters.length).toBeGreaterThan(4);
		for (const f of filters) expect(f, f).toMatch(/: none$/);
	});
});
