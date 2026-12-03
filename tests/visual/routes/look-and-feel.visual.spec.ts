import { expect, test } from '../../e2e/helpers/servers';
import { signInForVisual } from '../fixtures/auth';
import { tabBarMore } from '../../e2e/helpers/shell';
import { SNAPSHOT_OPTIONS, setPreferencesCookie, stabilise } from '../fixtures/stability';

/**
 * Visual regression: the Look and feel dialog (successor of the customizer sheet shot), open, in light and in
 * dark, and on a phone from the tab bar's More sheet. The dialog is a milk pane over the desk, so the shot is
 * the viewport with both.
 */

for (const mode of ['light', 'dark'] as const) {
	test(`@visual look and feel open (${mode})`, async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInForVisual(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
		await setPreferencesCookie(page, { mode });
		await page.goto('/home');
		await page.waitForLoadState('networkidle');
		await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
		await page.getByRole('button', { name: 'User menu' }).click();
		await page.getByRole('menuitem', { name: 'Look and feel…' }).click();
		await expect(page.getByRole('dialog', { name: 'Look and feel' })).toBeVisible();
		await stabilise(page);
		await expect(page).toHaveScreenshot(`look-and-feel-open-${mode}.png`, { ...SNAPSHOT_OPTIONS });
	});
}

test('@visual look and feel open on a phone (390 x 844)', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await signInForVisual(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
	await page.goto('/home');
	await page.waitForLoadState('networkidle');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	// the tab bar's More, exactly: Home's Today card has its own "N more to do"
	await tabBarMore(page).click();
	await page.getByRole('button', { name: 'Look and feel…' }).click();
	await expect(page.getByRole('dialog', { name: 'Look and feel' })).toBeVisible();
	await stabilise(page);
	await expect(page).toHaveScreenshot('look-and-feel-open-phone.png', { ...SNAPSHOT_OPTIONS });
});
