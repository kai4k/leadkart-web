import { expect, test, type Page } from './helpers/test';
import { resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';

/**
 * The breadcrumb in a real browser: its words show with room (bar >= 1000 px) and are visually hidden but
 * still read out below it (container query on the bar, never display:none).
 */
test.describe('top bar breadcrumb', () => {
	test.beforeEach(async ({ page }) => {
		await resetMock();
		await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	});

	const word = (page: Page) =>
		page.getByRole('navigation', { name: 'You are here' }).locator('[data-crumb-text]').first();

	test('shows its words on a wide bar', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		const b = await word(page).boundingBox();
		expect(b?.width ?? 0).toBeGreaterThan(20);
	});

	test('keeps them for assistive tech, visually hidden, on a narrow bar', async ({ page }) => {
		await page.setViewportSize({ width: 900, height: 800 });
		await expect(word(page)).toHaveText('Home');
		const b = await word(page).boundingBox();
		expect(b?.width ?? 99).toBeLessThanOrEqual(2);
		expect(await word(page).evaluate((e) => getComputedStyle(e).display)).not.toBe('none');
	});
});
