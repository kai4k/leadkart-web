import { test, expect, type Page } from './helpers/test';
import AxeBuilder from '@axe-core/playwright';
import { HOME_GREETING, signInAsTier } from './helpers/sign-in';
import { resetMock } from './helpers/mock';
import { setPrefs } from './helpers/materials';
import { settleForScan } from './helpers/settle';

/**
 * Automated WCAG 2.2 AA gate via Deque axe-core.
 *
 * Strategy: scope to <main> on signed-in routes so the page's findings are
 * not mixed with the shell's; the shell itself (top bar, dock, tab bar) has
 * its own scans below, in both dock positions and on a phone.
 *
 * Pass = zero serious/critical violations. Moderate + minor surface as
 * warnings in the report but don't fail CI (they require human review).
 */

async function expectNoSeriousOrCriticalViolations(page: Page, scope?: string): Promise<void> {
	// The page as a person reads it: hydrated, and no card still fading in (helpers/settle.ts). The sign-in
	// page renders in the browser after its data arrived, so a scan right after `goto` caught the card
	// mid-fade and measured its button half transparent.
	await settleForScan(page);
	let builder = new AxeBuilder({ page }).withTags([
		'wcag2a',
		'wcag2aa',
		'wcag21a',
		'wcag21aa',
		'wcag22aa',
		'best-practice'
	]);
	if (scope) builder = builder.include(scope);
	const results = await builder.analyze();
	const blocking = results.violations.filter(
		(v) => v.impact === 'critical' || v.impact === 'serious'
	);
	expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
}

test.describe('A11y — WCAG 2.2 AA via axe-core', () => {
	test.beforeEach(async ({ page }) => {
		// axe reads colours as painted: during the sign-in card's fade-in, text is part-transparent
		// and measures below AA although its resting colour passes. Same setting as tests/a11y.
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await resetMock();
	});

	test('signin page has no critical or serious violations', async ({ page }) => {
		await page.goto('/signin');
		await expectNoSeriousOrCriticalViolations(page);
	});

	test('design-system styleguide has no critical or serious violations', async ({ page }) => {
		await page.goto('/styleguide');
		await expect(page.getByRole('heading', { level: 1, name: /design system/i })).toBeVisible();
		await expectNoSeriousOrCriticalViolations(page);
	});

	test('the dock fixture (bottom, side, tucked) has no critical or serious violations', async ({
		page
	}) => {
		for (const [query, size] of [
			['?app=orders&counts=1&apps=all', { width: 1280, height: 800 }],
			['?app=orders&counts=1&apps=all', { width: 1280, height: 480 }]
		] as const) {
			await page.setViewportSize(size);
			await page.goto(`/styleguide/shell${query}`);
			await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
			await expectNoSeriousOrCriticalViolations(page);
		}
		await setPrefs(page, { dock: 'side' });
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/styleguide/shell?app=leads&counts=1');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await expectNoSeriousOrCriticalViolations(page);
	});

	test('the real shell (top bar, dock, tab bar, banners) has no critical or serious violations, both dock positions and a phone', async ({
		page
	}) => {
		for (const [dock, size] of [
			['bottom', { width: 1280, height: 800 }],
			['side', { width: 1280, height: 800 }],
			['bottom', { width: 390, height: 844 }]
		] as const) {
			// a fresh sign-in each time: the cookies of the last one would skip the form
			await page.context().clearCookies();
			await setPrefs(page, { dock });
			await page.setViewportSize(size);
			await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
			await expect(page.locator('html')).toHaveAttribute('data-dock', dock);
			await expectNoSeriousOrCriticalViolations(page);
		}
	});

	test('Home (tenant-admin) has no critical or serious violations', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		await expect(page.getByRole('heading', { level: 1, name: HOME_GREETING })).toBeVisible();
		await expectNoSeriousOrCriticalViolations(page, 'main');
	});

	test('settings/account/security has no critical or serious violations', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		await page.goto('/settings/account/security');
		await expect(page.getByRole('heading', { level: 2, name: 'Change password' })).toBeVisible();
		await expectNoSeriousOrCriticalViolations(page, 'main');
	});
});
