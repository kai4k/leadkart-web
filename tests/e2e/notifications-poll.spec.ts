import type { Page } from '@playwright/test';
import { expect, test } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { inboxPage, notice, unreadCount } from './helpers/notification-fixtures';
import { pageSettled } from './helpers/page-settled-waits';

/**
 * The bell refreshes on its own (W3 lists 4, Task 5): a notice that arrives while the person works shows on the badge
 * within a minute, with no navigation and no click. The browser's clock is the `running` fixture's: a minute is jumped.
 */

const bell = (page: Page) => page.getByRole('button', { name: /^Notifications/ });

test('the badge picks up a new notice within a minute, with no navigation', async ({ page }) => {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
	await pageSettled(page);
	// the first read says 2, every later one 5
	await registerMocks([unreadCount(5), unreadCount(2, 1), inboxPage([notice(1)])]);
	await page.goto('/home');
	await expect(page.locator('html[data-hydrated="true"]')).toBeAttached();
	await expect(bell(page)).toHaveAccessibleName('Notifications, 2 new');

	await page.clock.fastForward(61_000);
	await expect(bell(page)).toHaveAccessibleName('Notifications, 5 new');
});
