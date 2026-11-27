import { expect, test } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { resetMock } from './helpers/mock';

/**
 * The settings frame: Account settings are one working sheet. The sections are the frame's nav, the current
 * one marked; the page itself does not scroll at 1280 x 585, the open section scrolls inside its pane.
 */

test.describe('Account settings frame', () => {
	test.beforeEach(async () => {
		await resetMock();
	});

	test('the sections are the frame nav and Security is current', async ({ page }) => {
		await signInAsTier(page, { tier: 'tenant-user' });
		await page.goto('/settings/account/security');
		const nav = page.getByRole('navigation', { name: 'Account settings sections' });
		await expect(nav.getByRole('link')).toHaveText(['Profile', 'Security', 'Sessions']);
		await expect(nav.getByRole('link', { name: 'Security' })).toHaveAttribute(
			'aria-current',
			'page'
		);
	});

	test('the document does not scroll at 1280 x 585', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 585 });
		await signInAsTier(page, { tier: 'tenant-user' });
		await page.goto('/settings/account/security');
		await expect(page.getByRole('heading', { level: 2, name: 'Change password' })).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollHeight - document.documentElement.clientHeight
		);
		expect(overflow).toBeLessThanOrEqual(1);
	});
});
