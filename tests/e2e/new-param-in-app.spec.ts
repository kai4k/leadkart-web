import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';

/**
 * `?new=1` follows the URL, not the mount (W3 lists plan 2 fix wave, review B C1). Inside the app a create belongs
 * to, `n` and the New menu land on the same route: SvelteKit keeps the page component, so only the URL changes. The
 * create sheet still opens, the one-shot parameter leaves the address, a reload after closing never reopens it, and
 * Back returns to the page the person was on with no sheet.
 */
interface Case {
	app: string;
	/** a page of the app on the create's own route, without ?new=1 */
	start: string;
	permissions: string[];
	entry: string;
	dialog: string;
}

const CASES: Case[] = [
	{
		app: 'Leads',
		start: '/leads/hot',
		permissions: ['crm.leads.read', 'crm.leads.manage'],
		entry: 'New lead',
		dialog: 'Add lead'
	},
	{
		app: 'Orders',
		start: '/orders/quotations',
		permissions: ['orders.orders.read', 'orders.quotations.read', 'orders.quotations.manage'],
		entry: 'New quotation',
		dialog: 'New quotation'
	},
	{
		app: 'Payments',
		// n opens the app's first New entry: the receipt (the cheque is the second, in the New menu)
		start: '/payments/customers',
		permissions: ['orders.payments.read', 'orders.payments.record'],
		entry: 'Record receipt',
		dialog: 'Record receipt'
	},
	{
		app: 'Stock',
		start: '/inventory/medicines',
		permissions: ['inventory.catalog.read', 'inventory.catalog.manage'],
		entry: 'Add medicine',
		dialog: 'Add a medicine'
	},
	{
		app: 'Purchase (Suppliers)',
		start: '/purchase/suppliers',
		permissions: ['purchase.suppliers.read', 'purchase.suppliers.manage'],
		entry: 'New supplier',
		dialog: 'New supplier'
	}
];

async function closeSheet(page: Page, dialog: string) {
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: dialog })).toBeHidden();
}

test.describe('?new=1 inside the app it opens', () => {
	// the apps' list and picker reads are not what this spec is about: a 404 leaves an error line, never the sheet
	test.use({ allowUnregistered: true });

	for (const c of CASES) {
		test(`${c.app}: n and the New menu open the create on the same route`, async ({ page }) => {
			await page.setViewportSize({ width: 1280, height: 800 });
			await signInAsTier(page, { tier: 'tenant-user', permissions: c.permissions });
			await page.goto(c.start);
			await page.waitForSelector('html[data-hydrated="true"]');
			const sheet = page.getByRole('dialog', { name: c.dialog });

			// n, with focus on the page (not in a field)
			await page.locator('body').click({ position: { x: 1, y: 1 } });
			await page.keyboard.press('n');
			await expect(sheet).toBeVisible();
			await expect(page).not.toHaveURL(/new=1/);
			await closeSheet(page, c.dialog);

			// a reload after closing never reopens it
			await page.reload();
			await page.waitForSelector('html[data-hydrated="true"]');
			await expect(page).not.toHaveURL(/new=1/);
			await expect(sheet).toBeHidden();

			// the New menu's entry for the app the person is in
			await page.locator('[data-shell="topbar"]').getByRole('button', { name: 'New' }).click();
			await page.getByRole('menuitem', { name: c.entry }).click();
			await expect(sheet).toBeVisible();
			await expect(page).not.toHaveURL(/new=1/);
			await closeSheet(page, c.dialog);

			// Back: the entry the ask was replaced by goes, the page stays this app's, no sheet comes back
			await page.goBack();
			await expect(page).not.toHaveURL(/new=1/);
			await expect(sheet).toBeHidden();
		});
	}
});

test.describe("?new=1 on the create's own page is shallow", () => {
	// as above: the page's own list and picker reads are not what this spec is about, and the test asserts
	// the list is asked for nothing at all — a 404 would be one more call to count
	test.use({ allowUnregistered: true });

	test('Leads: n adds no history entry and reads no first screen again', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['crm.leads.read', 'crm.leads.manage']
		});
		// the page before the one under test: Back once, after the sheet closes, must land here
		await page.goto('/home');
		await page.waitForSelector('html[data-hydrated="true"]');
		await page.goto('/leads/all');
		await page.waitForSelector('html[data-hydrated="true"]');
		const sheet = page.getByRole('dialog', { name: 'Add lead' });
		const entries = await page.evaluate(() => history.length);

		const listReads: string[] = [];
		page.on('request', (r) => {
			if (new URL(r.url()).pathname === '/api/v1/leads') listReads.push(r.url());
		});
		await page.locator('body').click({ position: { x: 1, y: 1 } });
		await page.keyboard.press('n');
		await expect(sheet).toBeVisible();
		await expect(page).not.toHaveURL(/new=1/);
		expect(await page.evaluate(() => history.length)).toBe(entries);
		expect(listReads).toEqual([]);

		await closeSheet(page, 'Add lead');
		await page.goBack();
		await expect(page).toHaveURL(/\/home$/);
	});

	test('a link with ?new=1 opens the create once; a reload does not reopen it', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['crm.leads.read', 'crm.leads.manage']
		});
		await page.goto('/leads/all?new=1');
		await page.waitForSelector('html[data-hydrated="true"]');
		const sheet = page.getByRole('dialog', { name: 'Add lead' });
		await expect(sheet).toBeVisible();
		await expect(page).not.toHaveURL(/new=1/);
		await closeSheet(page, 'Add lead');
		await page.reload();
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(sheet).toBeHidden();
	});
});
