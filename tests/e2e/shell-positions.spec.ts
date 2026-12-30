import { expect, test, type Page } from './helpers/test';
import { resetMock } from './helpers/mock';
import { glass, opaque, paint } from './helpers/materials';
import { enterAcme } from './helpers/enter-scope';
import { DOCK_APP_KEYS } from './helpers/dock-apps';
import { animationsEnded, pointerOffDock } from './helpers/page-settled-waits';
import {
	barOf,
	box,
	dockOf,
	LAYOUT_UNIT,
	ROUTES,
	screenOf,
	signInForShell,
	tabbarOf,
	tabBarMore,
	visit
} from './helpers/shell';

/**
 * The shell's positions, on the real app (successor of shell-layouts.spec.ts, whose five layouts and four
 * navigation styles are gone): the dock at the bottom or on the side, auto-hide, the phone's tab bar, the
 * LeadKart operator inside a company, and the one-shape rule across routes. The page never overlaps the top
 * bar or the dock; the bar and the dock are glass (opaque under Solid); below 640 px the tab bar replaces the
 * dock. The look settings arrive through the `lk_ui` cookie, so the server writes them onto <html>.
 */

test.describe('dock positions', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	for (const dock of ['bottom', 'side'] as const)
		test(`${dock}: the page does not overlap the top bar or the dock (1280 x 800)`, async ({
			page
		}) => {
			await page.setViewportSize({ width: 1280, height: 800 });
			await signInForShell(page, { dock });
			await visit(page, '/settings/users');
			await expect(page.locator('html')).toHaveAttribute('data-dock', dock);
			// the page's own content (the screen's padding is the gutter)
			const main = await box(page.locator('main#main-content > div'));
			const bar = await box(barOf(page));
			const nav = await box(dockOf(page));
			expect(main.y, 'main below the bar').toBeGreaterThanOrEqual(bar.bottom);
			if (dock === 'bottom') {
				expect(main.bottom, 'main above the dock').toBeLessThanOrEqual(nav.y);
				// centred, one row
				expect(Math.abs(nav.x + nav.width / 2 - 640)).toBeLessThanOrEqual(1);
				expect(nav.width).toBeGreaterThan(nav.height);
			} else {
				expect(main.x, 'main beside the rail').toBeGreaterThanOrEqual(nav.right);
				expect(nav.x, 'the rail floats off the edge by the shell pad').toBeGreaterThan(0);
				expect(nav.height).toBeGreaterThan(nav.width);
			}
		});

	test('rtl: the side dock moves to the right edge and the page still clears the bar and the rail', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInForShell(page, { dock: 'side' });
		await visit(page, '/settings/users');
		await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
		const main = await box(page.locator('main#main-content > div'));
		const bar = await box(barOf(page));
		const nav = await box(dockOf(page));
		expect(main.y).toBeGreaterThanOrEqual(bar.bottom);
		expect(nav.x, 'the rail is at the inline start, now the right edge').toBeGreaterThan(640);
		expect(main.right, 'main ends before the rail starts').toBeLessThanOrEqual(nav.x);
	});

	for (const dock of ['bottom', 'side'] as const)
		test(`${dock}, auto-hide: the dock waits off screen, Tab brings it back, and its handle keeps it`, async ({
			page
		}) => {
			await page.setViewportSize({ width: 1280, height: 800 });
			await signInForShell(page, { dock, autoHideDock: 'on' });
			await visit(page, '/settings/users');
			const nav = dockOf(page);
			const hidden = await box(nav);
			// off the screen's edge (the handle stays)
			// (the slide ends on a sub-pixel in Firefox: one pixel, as dock.spec allows)
			if (dock === 'bottom') expect(hidden.y).toBeGreaterThanOrEqual(799);
			else expect(hidden.right).toBeLessThanOrEqual(1);
			// Tab reaches the dock and it slides into view. The slide is read once it has ENDED, not after a pause: WebKit
			// starts a transition at its next rendering update, which on a loaded Linux runner came after the 400 ms the
			// pause allowed (the dock had not moved at all).
			for (let i = 0; i < 30; i++) {
				await page.keyboard.press('Tab');
				if ((await page.locator('[data-shell="dock"] :focus-visible').count()) > 0) break;
			}
			await animationsEnded(page);
			const shown = await box(nav);
			if (dock === 'bottom') expect(shown.bottom).toBeLessThanOrEqual(800);
			else expect(shown.x).toBeGreaterThanOrEqual(0);
			// the handle has a name and aria-pressed, and pressing it keeps the dock in view
			const handle = page.getByRole('button', { name: 'Keep the dock in view' });
			await expect(handle).toHaveAttribute('aria-pressed', 'false');
			await handle.click();
			await expect(handle).toHaveAttribute('aria-pressed', 'true');
			// the pointer leaves: a dock that was not kept would start its slide away now; read it once any slide has ended
			await page.mouse.move(640, 10);
			await animationsEnded(page);
			const kept = await box(nav);
			expect(kept.x).toBeGreaterThanOrEqual(0);
			expect(kept.bottom).toBeLessThanOrEqual(800);
		});
});

test.describe('the screen is the one scroller', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('it is keyboard-reachable (a tab stop) only while it scrolls, and a short page leaves it alone', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInForShell(page);
		await visit(page, '/home');
		const screen = screenOf(page);
		await expect(screen).not.toHaveAttribute('tabindex', /.*/);
		// the content grows past the screen: it takes a tab stop (WCAG 2.1.1) ...
		await page.evaluate(() => {
			const filler = document.createElement('div');
			filler.id = 'e2e-filler';
			filler.style.height = '3000px';
			document.querySelector('#main-content')!.append(filler);
		});
		await expect(screen).toHaveAttribute('tabindex', '0');
		// ... the arrow keys scroll it once it has focus ...
		await screen.focus();
		await page.keyboard.press('PageDown');
		await expect.poll(() => screen.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
		// ... and shrinking the content gives the tab stop back
		await page.evaluate(() => document.querySelector('#e2e-filler')!.remove());
		await expect(screen).not.toHaveAttribute('tabindex', /.*/);
		expect(await screen.evaluate((el) => el.scrollTop)).toBe(0);
	});
});

test.describe('the phone: the tab bar replaces the dock', () => {
	test.use({ viewport: { width: 390, height: 844 } });
	test.beforeEach(async () => {
		await resetMock();
	});

	for (const dock of ['bottom', 'side'] as const)
		test(`${dock} dock setting: the dock is hidden, the tab bar is there, More opens a named dialog with the account (390 x 844)`, async ({
			page
		}) => {
			await signInForShell(page, { dock });
			await visit(page, '/settings/users');
			await expect(page.locator('[data-shell="dock"]')).toBeHidden();
			await expect(tabbarOf(page)).toBeVisible();
			const more = tabBarMore(page);
			await more.click();
			const dialog = page.getByRole('dialog', { name: 'More apps' });
			await expect(dialog).toBeVisible();
			await expect(dialog.getByRole('button', { name: 'Sign out' })).toBeVisible();
			await expect(dialog.getByRole('link', { name: 'Account & Security' })).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(dialog).toBeHidden();
			// focus returns to the control that opened it
			await expect(more).toBeFocused();
		});

	test('the top bar is exactly the page title, search and the bell; New is the tab bar centre', async ({
		page
	}) => {
		await signInForShell(page);
		await visit(page, '/home');
		const bar = barOf(page);
		const controls = await bar.evaluate((el) =>
			[...el.querySelectorAll<HTMLElement>('a, button, [data-phone-title]')]
				.filter((e) => e.getClientRects().length > 0)
				.map((e) =>
					e.getAttribute('data-phone-title') !== null
						? 'title'
						: (e.getAttribute('aria-label') ?? e.textContent?.trim())
				)
		);
		expect(controls).toEqual([
			'title',
			expect.stringMatching(/^Search/),
			expect.stringMatching(/^Notifications/)
		]);
		await expect(tabbarOf(page).getByRole('button', { name: 'New' })).toBeVisible();
	});

	test('tab labels are never cut: every name shows whole (390, 360 and 320; under 360 the bar scrolls inside itself)', async ({
		page
	}) => {
		await signInForShell(page);
		await visit(page, '/home');
		for (const width of [390, 360, 320]) {
			await page.setViewportSize({ width, height: 780 });
			// a frame at the new width (its resize handled), then the reflow's motion ended
			await page.waitForFunction((w) => window.innerWidth === w, width);
			await animationsEnded(page);
			const cut = await tabbarOf(page).evaluate((bar) =>
				[
					...bar.querySelectorAll<HTMLElement>(
						'a[data-app] > span:last-child, button[data-more] > span:last-child'
					)
				].map((s) => ({
					text: s.textContent?.trim(),
					clipped: s.scrollWidth > s.clientWidth,
					ellipsis: getComputedStyle(s).textOverflow === 'ellipsis',
					size: parseFloat(getComputedStyle(s).fontSize)
				}))
			);
			expect(cut.length).toBeGreaterThanOrEqual(3);
			for (const s of cut) {
				expect(s.clipped, `${width}: "${s.text}" is clipped`).toBe(false);
				expect(s.ellipsis, `${width}: "${s.text}" has an ellipsis`).toBe(false);
				expect(s.size, `${width}: "${s.text}" is at least 12 px`).toBeGreaterThanOrEqual(12);
			}
			// and the whole bar fits the screen
			const b = await box(tabbarOf(page));
			expect(b.right).toBeLessThanOrEqual(width);
			const inner = await tabbarOf(page).evaluate((el) => {
				const nav = el.querySelector('nav')!;
				return {
					over: nav.scrollWidth - nav.clientWidth,
					overflowX: getComputedStyle(nav).overflowX,
					scrollbar: getComputedStyle(nav).scrollbarWidth
				};
			});
			// 360 and up it fits. Under 360 it MAY scroll inside itself (the dock's pattern): whether it overflows at
			// all depends on the engine's font metrics (WebKit fits the labels at 320), so overflow is never asserted;
			// what is asserted is that if it does, the last tab can be scrolled into view and sits inside the bar.
			if (width >= 360) expect(inner.over, `${width}: fits`).toBeLessThanOrEqual(0);
			else if (inner.over > 0) {
				const last = tabbarOf(page).locator('nav').locator('a[data-app], button[data-more]').last();
				await last.scrollIntoViewIfNeeded();
				const l = await box(last);
				const bar = await box(tabbarOf(page));
				expect(l.right, `${width}: the last tab scrolls into view`).toBeLessThanOrEqual(
					bar.right + LAYOUT_UNIT
				);
			}
			expect(inner.overflowX).toBe('auto');
			expect(inner.scrollbar).toBe('none');
			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth - document.documentElement.clientWidth
				),
				`${width}: the page does not scroll sideways`
			).toBeLessThanOrEqual(0);
		}
	});
});

test.describe('the shell on materials', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('glass: the top bar and the dock blur and are translucent, with no ::after fade', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInForShell(page);
		await visit(page, '/home');
		glass(await paint(barOf(page)), 'topbar');
		glass(await paint(dockOf(page)), 'dock');
		const after = await barOf(page).evaluate((el) => getComputedStyle(el, '::after').content);
		expect(['none', 'normal']).toContain(after);
	});

	test('Solid: the bar and the dock are opaque with no backdrop filter', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInForShell(page, { transparency: 'off' });
		await visit(page, '/home');
		opaque(await paint(barOf(page)), 'topbar');
		opaque(await paint(dockOf(page)), 'dock');
	});
});

test.describe('the dock has one shape on every route (the owner rule)', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	/** The dock's whole shape: its box and, per item, its box, the pebble's box and transform, the label's box and look. */
	async function shape(page: Page) {
		await pointerOffDock(page, 640, 300);
		return dockOf(page).evaluate((nav) => {
			const rect = (e: Element | null) => {
				const r = e?.getBoundingClientRect();
				return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
			};
			return {
				nav: rect(nav),
				items: [...nav.querySelectorAll('a[data-app]')].map((a) => {
					const pebble = a.querySelector('[data-app-pebble]');
					const label = a.querySelector('span:not([data-app-pebble]):not([data-slot])');
					const ls = label ? getComputedStyle(label) : null;
					return {
						app: a.getAttribute('data-app'),
						item: rect(a),
						width: getComputedStyle(a).width,
						pebble: rect(pebble),
						pebbleTransform: pebble ? getComputedStyle(pebble).transform : null,
						label: rect(label),
						labelVisibility: ls?.visibility,
						labelOpacity: ls?.opacity
					};
				})
			};
		});
	}

	for (const dock of ['bottom', 'side'] as const)
		test(`${dock}: /home, /settings/users, /settings/roles and /operator/tenants show the identical dock`, async ({
			page
		}) => {
			await page.setViewportSize({ width: 1440, height: 900 });
			await signInForShell(page, { dock });
			const shapes = [];
			for (const route of ROUTES) {
				await visit(page, route);
				shapes.push({ route, ...(await shape(page)) });
			}
			const [first, ...rest] = shapes;
			expect(first!.items.length).toBe(DOCK_APP_KEYS.length);
			for (const s of rest) {
				expect(s.nav, `${s.route} dock box`).toEqual(first!.nav);
				expect(s.items, `${s.route} items`).toEqual(first!.items);
			}
			// and the one that is current moves with the route, nothing else does
			await visit(page, '/operator/tenants');
			await expect(dockOf(page).locator('a[aria-current="page"]')).toHaveAttribute(
				'data-app',
				'companies'
			);
		});
});

test.describe('a LeadKart operator inside a company', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('768 x 1024: the dock shows Home, Companies (current), Leads, Orders, Stock; it scrolls inside itself, never wraps; exiting restores the normal dock', async ({
		page
	}) => {
		await enterAcme(page, {}, 768, 1024);
		const nav = dockOf(page);
		await expect(nav).toBeVisible();
		const apps = await nav
			.locator('a[data-app]')
			.evaluateAll((els) => els.map((e) => e.getAttribute('data-app')));
		expect(apps).toEqual(['home', 'leads', 'orders', 'payments', 'stock', 'companies']);
		await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute('data-app', 'companies');
		for (const gone of ['People', 'Team', 'Settings'])
			await expect(nav.getByRole('link', { name: gone })).toHaveCount(0);
		// no wrap, no page overflow: one row, every name whole, the page does not scroll sideways
		const m = await nav.evaluate((el) => {
			const tops = [...el.querySelectorAll('a[data-app]')].map((a) =>
				Math.round(a.getBoundingClientRect().top)
			);
			return {
				oneRow: new Set(tops).size === 1,
				doc: document.documentElement.scrollWidth - document.documentElement.clientWidth
			};
		});
		expect(m.oneRow, 'one row').toBe(true);
		expect(m.doc).toBeLessThanOrEqual(0);
		const b = await box(nav);
		expect(b.x).toBeGreaterThanOrEqual(0);
		expect(b.right).toBeLessThanOrEqual(768);

		// exiting the context restores the normal dock (a super user at home: every app, Settings last)
		await page
			.getByRole('region', { name: 'Tenant context' })
			.getByRole('button', { name: 'Exit context' })
			.click();
		await page.waitForURL(/\/operator\/tenants$/);
		const normal = await dockOf(page)
			.locator('a[data-app]')
			.evaluateAll((els) => els.map((e) => e.getAttribute('data-app')));
		expect(normal).toEqual([...DOCK_APP_KEYS]);
		await expect(dockOf(page).locator('a[aria-current="page"]')).toHaveAttribute(
			'data-app',
			'companies'
		);
	});

	test('with many apps the dock scrolls inside itself on a short desk, and the screen stays clear of it', async ({
		page
	}) => {
		await enterAcme(page, {}, 700, 800);
		const screen = await box(screenOf(page));
		const nav = await box(dockOf(page));
		expect(screen.bottom).toBeLessThanOrEqual(nav.y + LAYOUT_UNIT);
	});
});

test.describe('leaving a dirty form is declined', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the crumbs and the primary-action flag stay on the page that was not left', async ({
		page
	}) => {
		const { signInAsTier } = await import('./helpers/sign-in');
		const { registerMocks } = await import('./helpers/mock');
		const { fakeTenantDto, TEST_TENANT_ID } = await import('./helpers/fake-jwt');
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.tenants.update'],
			// New is in the bar only for a viewer who may create something (New role)
			effective_permissions: [
				'tenant.admin',
				'identity.tenants.view',
				'identity.tenants.update',
				'platform.roles.manage'
			]
		});
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/tenants/${TEST_TENANT_ID}`,
				status: 200,
				body: fakeTenantDto({
					id: TEST_TENANT_ID,
					slug: 'acme',
					legal_name: 'Acme Pharma Pvt Ltd',
					display_name: 'Acme'
				})
			}
		]);
		await page.goto('/settings/tenant/profile');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		const crumbs = page.getByRole('navigation', { name: 'You are here' });
		const newButton = page.getByRole('button', { name: 'New', exact: true });
		// the page says what it is: a crumb and a main action of its own (New steps back to tonal)
		await expect(crumbs.getByText('Profile')).toBeVisible();
		await expect(newButton).toBeVisible();
		const bg = () => newButton.evaluate((b) => getComputedStyle(b).backgroundColor);

		await page.getByLabel(/display name/i).fill('Typed but not saved');
		await animationsEnded(page); // the button's own colour transition has ended (a pause guessed at it; WebKit took longer)
		const before = await bg();
		let asked = '';
		page.once('dialog', (d) => {
			asked = d.message();
			void d.dismiss();
		});
		await page.getByRole('link', { name: 'Statutory IDs' }).click();
		await expect.poll(() => asked).toContain('unsaved changes');
		await expect(page).toHaveURL(/\/settings\/tenant\/profile/);
		// declined: still the same page, so still its crumb and its main action
		await expect(crumbs.getByText('Profile')).toBeVisible();
		// a flag that had moved would be fading now: read the fill once any transition has ended
		await animationsEnded(page);
		expect(await bg()).toBe(before);

		// confirmed: the route changes and the shell forgets the old page's crumb
		page.once('dialog', (d) => void d.accept());
		await page.getByRole('link', { name: 'Statutory IDs' }).click();
		await expect(page).toHaveURL(/\/settings\/tenant\/statutory/);
		await expect(crumbs.getByText('Profile')).toHaveCount(0);
		// and the flag went with it: New is the filled brand again (a different fill than the tonal one)
		await expect.poll(bg).not.toBe(before);
	});
});
