import { expect, test, type Page } from './helpers/test';
import { registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakePage } from '../support/fake/playwright.ts';

/**
 * The New menu offers every create a person may use (W3 lists plan 2 Task 9): a sales rep who may manage leads is
 * offered New lead in the top bar (desktop) and in the tab bar's New (phone); it lands on the Leads list with the
 * create sheet open, and the one-shot `?new=1` leaves the address.
 */
async function open(page: Page) {
	await registerMocks([
		{
			method: 'GET',
			path: '/api/v1/crm/leads',
			status: 200,
			body: fakePage(() => null, 0, { sort: 'created:desc' })
		},
		{ method: 'GET', path: '/api/v1/users/names', status: 200, body: { names: [] } }
	]);
	await signInAsTier(page, {
		tier: 'tenant-user',
		permissions: ['crm.leads.read', 'crm.leads.manage']
	});
	await page.goto('/home');
	await page.waitForSelector('html[data-hydrated="true"]');
}

async function pickNewLead(page: Page) {
	await page.getByRole('menuitem', { name: 'New lead' }).click();
	await expect(page.getByRole('dialog', { name: 'Add lead' })).toBeVisible();
	await expect(page).toHaveURL(/\/leads\/all$/);
}

test.describe('the New menu', () => {
	// Home, where the menu is opened, reads its widgets: they are not what this spec is about
	test.use({ allowUnregistered: true });

	test('desktop: the top bar offers New lead and it opens the create sheet', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await open(page);
		await page.locator('[data-shell="topbar"]').getByRole('button', { name: 'New' }).click();
		await pickNewLead(page);
	});

	test('phone: the tab bar keeps New and offers New lead', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page);
		await page
			.locator('[data-shell="tabbar"]')
			.getByRole('button', { name: 'New', exact: true })
			.click();
		await pickNewLead(page);
	});
});
