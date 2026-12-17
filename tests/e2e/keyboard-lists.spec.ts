import { expect, test } from './helpers/servers';

/**
 * Keyboard-first lists (W3 lists plan 2 Task 8) on the REAL ListPane, the catalogue's layout fixture: j / k walk the
 * rows, x picks one in a bulk list, Enter opens one (the sheet that lists them is unit-tested over the registry).
 */
test('a list walks with j and k, x picks a row, Enter opens it', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto('/styleguide/layout?section=list&select=1');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	const pane = page.getByTestId('demo-list');
	const rows = pane.locator('[data-slot="list-row"] > a');
	await rows.first().focus();
	await page.keyboard.press('j');
	await expect(rows.nth(1)).toBeFocused();
	await page.keyboard.press('k');
	await expect(rows.first()).toBeFocused();
	await page.keyboard.press('x');
	await expect(pane.locator('[data-slot="list-row"]').first()).toHaveAttribute('data-selected', '');
	await expect(pane.getByText('Selected: 1')).toBeVisible();
	await page.keyboard.press('x');
	await expect(pane.getByText('Selected: 1')).toBeHidden();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/[?&]order=/);
});
