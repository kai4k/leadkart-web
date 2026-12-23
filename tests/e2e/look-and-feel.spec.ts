import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './helpers/test';
import { registerMocks, resetMock } from './helpers/mock';
import { savedLookMocks } from './helpers/preferences-mock';
import { DEFAULT_PREFERENCES } from '../../src/lib/features/preferences/schema';
import { signInAsTier } from './helpers/sign-in';
import { openLookAndFeel } from './helpers/materials';
import { tabBarMore } from './helpers/shell';
import { animationsEnded } from './helpers/settle';

/**
 * Look and feel (successor of customizer.spec.ts): the milk dialog the user menu opens. It writes the `lk_ui`
 * preferences only (palette, mode, dock, hide the dock, density, transparency): every control re-skins the page
 * through <html data-*> at once (no reload), the next server render carries the same attributes (the first byte,
 * no flash), Reset restores the defaults, and nothing is injected at runtime (CSP stays strict). The user menu
 * also has the two quick settings (palette, dock) and, on a phone, Look and feel is in the tab bar's More sheet.
 */

const DEFAULTS = {
	'data-mode': 'light',
	'data-palette': 'iris',
	'data-dock': 'bottom',
	'data-dock-autohide': 'off',
	'data-density': 'comfortable',
	'data-transparency': 'glass',
	'data-shortcuts': 'on'
} as const;

const attr = (page: Page, name: string) => page.locator('html').getAttribute(name);
const htmlTag = (body: string) => /<html[^>]*>/.exec(body)?.[0] ?? '';

async function signIn(page: Page) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
	await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
}
async function open(page: Page) {
	await signIn(page);
	await openLookAndFeel(page);
}
const pick = (page: Page, group: string, option: string) =>
	page.getByRole('radiogroup', { name: group }).getByRole('radio', { name: option }).click();

test.describe('Look and feel', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('mode, palette and dock update <html> with no reload; the next server render has them; Reset undoes them', async ({
		page
	}) => {
		await open(page);
		const navigations: string[] = [];
		page.on('framenavigated', (f) => f === page.mainFrame() && navigations.push(f.url()));

		await pick(page, 'Dock position', 'Side');
		await pick(page, 'Mode', 'Dark');
		await pick(page, 'Colour palette', 'Ocean');
		expect(await attr(page, 'data-dock')).toBe('side');
		expect(await attr(page, 'data-mode')).toBe('dark');
		expect(await attr(page, 'data-palette')).toBe('ocean');
		expect(navigations).toEqual([]);

		// the radios report the choice
		await expect(
			page.getByRole('radiogroup', { name: 'Dock position' }).getByRole('radio', { name: 'Side' })
		).toHaveAttribute('aria-checked', 'true');

		// the next server render carries the same attributes (cookie, not a client-only state)
		const tag = htmlTag(await (await page.request.get('/home')).text());
		expect(tag).toContain('data-dock="side"');
		expect(tag).toContain('data-mode="dark"');
		expect(tag).toContain('data-palette="ocean"');

		await page.getByRole('button', { name: 'Reset to defaults' }).click();
		for (const [name, value] of Object.entries(DEFAULTS))
			expect(await attr(page, name), name).toBe(value);
		const reset = htmlTag(await (await page.request.get('/home')).text());
		for (const [name, value] of Object.entries(DEFAULTS))
			expect(reset, name).toContain(`${name}="${value}"`);
	});

	test('picking Coral sets data-palette="coral" and it persists across a reload (the attribute is in the first byte)', async ({
		page
	}) => {
		await open(page);
		// Go as it is after the save: it holds Coral. With the sign-in look (Iris) still answered, the shell's read after
		// the reload says "saved: Iris" and rightly wins, so the spec passed only when it looked before that read landed.
		const [heldRead, heldSave] = savedLookMocks({ ...DEFAULT_PREFERENCES, palette: 'coral' });
		await registerMocks([heldSave]);
		await pick(page, 'Colour palette', 'Coral');
		expect(await attr(page, 'data-palette')).toBe('coral');
		const first = await page.request.get('/home');
		expect(htmlTag(await first.text())).toContain('data-palette="coral"');
		await registerMocks([heldRead]);
		await page.reload();
		await expect(page.locator('html')).toHaveAttribute('data-palette', 'coral');
		// before any script ran: the server-rendered tag already said so
		expect(await page.evaluate(() => document.documentElement.getAttribute('data-palette'))).toBe(
			'coral'
		);
	});

	test('Side moves the dock to the start edge, Bottom puts it back under the screen', async ({
		page
	}) => {
		await open(page);
		await page.setViewportSize({ width: 1280, height: 800 });
		const dock = page.locator('[data-shell="dock"] nav');
		await pick(page, 'Dock position', 'Side');
		// the shell has moved the dock before the panel is closed: in WebKit on Linux (software paint) the frames of that
		// re-layout took seconds, and the panel's closing waits for frames
		await animationsEnded(page);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog', { name: 'Look and feel' })).toBeHidden();
		let b = (await dock.boundingBox())!;
		expect(b.x, 'at the start edge').toBeLessThan(80);
		expect(b.height, 'a rail: taller than wide').toBeGreaterThan(b.width);
		await openLookAndFeel(page);
		await pick(page, 'Dock position', 'Bottom');
		await animationsEnded(page);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog', { name: 'Look and feel' })).toBeHidden();
		b = (await dock.boundingBox())!;
		expect(b.y + b.height, 'under the screen').toBeGreaterThan(700);
		expect(b.width, 'a bar: wider than tall').toBeGreaterThan(b.height);
	});

	test('every group re-skins one attribute', async ({ page }) => {
		await open(page);
		const cases = [
			['Mode', 'Dark', 'data-mode', 'dark'],
			['Transparency', 'Tinted', 'data-transparency', 'reduced'],
			['Transparency', 'Solid', 'data-transparency', 'off'],
			['Colour palette', 'Emerald', 'data-palette', 'emerald'],
			['Dock position', 'Side', 'data-dock', 'side'],
			['Hide the dock', 'Hide until needed', 'data-dock-autohide', 'on'],
			['Density', 'Compact', 'data-density', 'compact'],
			['Single-key shortcuts', 'Off', 'data-shortcuts', 'off'],
			['Mode', 'Auto (follows your device)', 'data-mode', 'auto']
		] as const;
		for (const [group, option, name, value] of cases) {
			await pick(page, group, option);
			expect(await attr(page, name), `${group}: ${option}`).toBe(value);
		}
	});

	test('offers exactly seven groups: none of the retired layout, navigation, width, sidebar or colour axes', async ({
		page
	}) => {
		await open(page);
		const names = [
			'Colour palette',
			'Mode',
			'Dock position',
			'Hide the dock',
			'Density',
			'Transparency',
			'Single-key shortcuts'
		];
		// each group's accessible name, in order, as the browser computes it (its heading, by aria-labelledby). Not an
		// `evaluateAll` over the named dialog: under Playwright 1.65 that crashes the Firefox 159 page every time
		const groups = page.getByRole('dialog', { name: 'Look and feel' }).getByRole('radiogroup');
		await expect(groups).toHaveCount(names.length);
		for (const [i, name] of names.entries()) await expect(groups.nth(i)).toHaveAccessibleName(name);
	});

	test('Single-key shortcuts Off: ? opens nothing, and the setting survives a reload (WCAG 2.1.4)', async ({
		page
	}) => {
		await open(page);
		const here = page.url();
		await pick(page, 'Single-key shortcuts', 'Off');
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog', { name: 'Look and feel' })).toBeHidden();
		await page.reload();
		await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
		expect(await attr(page, 'data-shortcuts')).toBe('off');
		await page.locator('body').click({ position: { x: 1, y: 1 } });
		await page.keyboard.press('Shift+Slash');
		await page.keyboard.press('g');
		await page.keyboard.press('h');
		await expect(page.getByRole('dialog')).toHaveCount(0);
		expect(page.url()).toBe(here);
	});

	test('Transparency: Solid updates <html> with no reload, the next server render has it, and the hint is on screen', async ({
		page
	}) => {
		await open(page);
		const navigations: string[] = [];
		page.on('framenavigated', (f) => f === page.mainFrame() && navigations.push(f.url()));
		await expect(page.getByRole('radiogroup', { name: 'Transparency' })).toBeVisible();
		await expect(page.getByText(/Chrome and Edge/)).toBeVisible();
		await pick(page, 'Transparency', 'Solid');
		expect(await attr(page, 'data-transparency')).toBe('off');
		expect(navigations).toEqual([]);
		await expect(
			page.getByRole('radiogroup', { name: 'Transparency' }).getByRole('radio', { name: 'Solid' })
		).toHaveAttribute('aria-checked', 'true');
		expect(htmlTag(await (await page.request.get('/home')).text())).toContain(
			'data-transparency="off"'
		);
		// the material tokens follow the level: opaque fills, no backdrop filter
		const tokens = await page.evaluate(() => {
			const cs = getComputedStyle(document.documentElement);
			return {
				filter: cs.getPropertyValue('--material-bar-filter').trim(),
				plate: cs.getPropertyValue('--brand-plate-solid').trim()
			};
		});
		expect(tokens).toEqual({ filter: 'none', plate: '1' });
		await page.getByRole('button', { name: 'Reset to defaults' }).click();
		expect(await attr(page, 'data-transparency')).toBe('glass');
	});

	test('the live preview tile follows the choices and the keyboard moves through a group', async ({
		page
	}) => {
		await open(page);
		const tile = page.locator('[data-look-preview]');
		await expect(tile).toBeVisible();
		await pick(page, 'Dock position', 'Side');
		await expect(tile).toHaveAttribute('data-lp-dock', 'side');
		await pick(page, 'Density', 'Compact');
		await expect(tile).toHaveAttribute('data-lp-density', 'compact');
		const first = page
			.getByRole('radiogroup', { name: 'Colour palette' })
			.getByRole('radio', { name: 'Iris' });
		await first.focus();
		await page.keyboard.press('ArrowRight');
		await expect(
			page.getByRole('radiogroup', { name: 'Colour palette' }).getByRole('radio', { name: 'Ocean' })
		).toBeFocused();
		expect(await attr(page, 'data-palette')).toBe('ocean');
	});

	test('Escape closes it and focus returns to the user pill', async ({ page }) => {
		await open(page);
		await page.keyboard.press('Escape');
		await expect(page.getByRole('dialog', { name: 'Look and feel' })).toBeHidden();
		await expect(page.getByRole('button', { name: 'User menu' })).toBeFocused();
	});

	test('the user menu has the quick palette and dock; they write the same preferences', async ({
		page
	}) => {
		await signIn(page);
		await page.getByRole('button', { name: 'User menu' }).click();
		await page.getByRole('menuitemradio', { name: 'Emerald' }).click();
		expect(await attr(page, 'data-palette')).toBe('emerald');
		// a radio item keeps the menu open (try the palettes one after another)
		await page.getByRole('menuitemradio', { name: 'Side' }).click();
		expect(await attr(page, 'data-dock')).toBe('side');
		// the top bar has no mode toggle, no theme-settings button and no sidebar toggle any more
		for (const name of [
			'Switch between light and dark mode',
			'Open theme settings',
			'Toggle sidebar'
		])
			await expect(page.getByRole('button', { name })).toHaveCount(0);
	});

	test('no CSP violation while choosing, and nothing is announced as an alert', async ({
		page
	}) => {
		const violations: string[] = [];
		page.on('console', (m) => {
			if (/content security policy/i.test(m.text())) violations.push(m.text());
		});
		await open(page);
		await pick(page, 'Mode', 'Dark');
		await pick(page, 'Colour palette', 'Coral');
		expect(violations).toEqual([]);
		await expect(
			page.getByRole('dialog', { name: 'Look and feel' }).locator('[role="alert"], [aria-live]')
		).toHaveCount(0);
	});

	test('the open dialog has no serious or critical axe violation, in light and dark', async ({
		page
	}) => {
		// the dialog over a light page: the Home's world paints slowly in WebKit on Linux (its first frame took 8.8 s),
		// and a scan of the dialog has nothing to learn from it
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'identity.users.view', 'identity.roles.view']
		});
		await registerMocks([
			{ method: 'GET', path: '/api/v1/users', status: 200, body: { users: [], has_more: false } },
			{ method: 'GET', path: '/api/v1/roles', status: 200, body: { has_more: false, roles: [] } }
		]);
		await page.goto('/settings/users');
		await page.locator('html[data-hydrated="true"]').waitFor({ state: 'attached' });
		await openLookAndFeel(page);
		for (const mode of ['Light', 'Dark']) {
			await pick(page, 'Mode', mode);
			// colours transition when the mode flips: measure the settled page
			await animationsEnded(page);
			const result = await new AxeBuilder({ page })
				.include('[role="dialog"]')
				.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
				.analyze();
			const bad = result.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? ''));
			expect(
				bad.map((v) => `${mode}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
			).toEqual([]);
		}
	});
});

test.describe('Look and feel on a phone', () => {
	test.use({ viewport: { width: 390, height: 844 } });
	test.beforeEach(async () => {
		await resetMock();
	});

	test('is reached from the tab bar More sheet, fits the screen, and a pick still works', async ({
		page
	}) => {
		await signIn(page);
		// the tab bar's More, exactly: Home's Today card has its own "N more to do"
		await tabBarMore(page).click();
		await page.getByRole('button', { name: 'Look and feel…' }).click();
		const dialog = page.getByRole('dialog', { name: 'Look and feel' });
		await expect(dialog).toBeVisible();
		const box = (await dialog.boundingBox())!;
		expect(box.x).toBeGreaterThanOrEqual(0);
		expect(box.x + box.width).toBeLessThanOrEqual(390);
		await pick(page, 'Colour palette', 'Emerald');
		expect(await attr(page, 'data-palette')).toBe('emerald');
		// no horizontal scroll inside the dialog
		expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
	});
});
