import { expect, test } from './helpers/servers';

/**
 * The list toolbar's sort menu (W3 lists plan 2 Task 2) on the REAL component, the styleguide's Patterns demo: it opens
 * from the keyboard, Escape closes it with focus back on the trigger, and a picked order is `sort=key:dir` in the URL
 * (the default never is).
 */
const PATTERNS = '/styleguide?only=patterns';

test('the sort menu opens with the keyboard, Escape closes it, and the URL holds sort=', async ({
	page
}) => {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto(PATTERNS);
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	const trigger = page.getByTestId('styleguide-sort-menu').getByRole('button', { name: /^Sort:/ });
	await expect(trigger).toHaveText(/Sort: Newest first/);

	await trigger.focus();
	await page.keyboard.press('Enter');
	// "Sort" names the radio group, once (A-M11)
	const menu = page.getByRole('menu').filter({ has: page.getByRole('group', { name: 'Sort' }) });
	await expect(menu).toBeVisible();
	await expect(menu.getByRole('menuitemradio', { name: 'Newest first' })).toHaveAttribute(
		'aria-checked',
		'true'
	);
	await page.keyboard.press('Escape');
	await expect(menu).toBeHidden();
	await expect(trigger).toBeFocused();

	await page.keyboard.press('Enter');
	await menu.getByRole('menuitemradio', { name: 'Name A to Z' }).click();
	await expect(page).toHaveURL(/[?&]sort=name%3Aasc(&|$)/);
	await expect(trigger).toHaveText(/Sort: Name A to Z/);

	await trigger.click();
	await menu.getByRole('menuitemradio', { name: 'Newest first' }).click();
	await expect(page).not.toHaveURL(/[?&]sort=/);
});
