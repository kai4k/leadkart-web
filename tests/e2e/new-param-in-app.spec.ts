import { expect, test, type Page } from './helpers/test';
import { signInAsTier } from './helpers/sign-in';
import { registerMocks, type MockFixture } from './helpers/mock';
import { CATALOG_LOOKUPS, EMPTY_STOCK_PAGE } from './helpers/stock-fixtures';
import { QuotationPricingRulesDto } from '../../src/lib/api/generated/openapi-zod';
import { fake, fakePage } from '../support/fake/playwright.ts';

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
	/** what the page and its create sheet read */
	reads: MockFixture[];
}

const get = (path: string, body: unknown): MockFixture => ({
	method: 'GET',
	path: `/api/v1/${path}`,
	status: 200,
	body
});
const NO_ROWS = fakePage(() => null, 0, { sort: 'created:desc' });
const LEADS = [get('crm/leads', NO_ROWS)];

const CASES: Case[] = [
	{
		app: 'Leads',
		start: '/leads/hot',
		permissions: ['crm.leads.read', 'crm.leads.manage'],
		entry: 'New lead',
		dialog: 'Add lead',
		reads: LEADS
	},
	{
		app: 'Orders',
		start: '/orders/quotations',
		permissions: ['orders.orders.read', 'orders.quotations.read', 'orders.quotations.manage'],
		entry: 'New quotation',
		dialog: 'New quotation',
		reads: [
			get('orders/quotations', NO_ROWS),
			get(
				'orders/quotations/pricing-rules',
				fake(QuotationPricingRulesDto, {}, { seed: 'pricing-rules' })
			)
		]
	},
	{
		app: 'Payments',
		// n opens the app's first New entry: the receipt (the cheque is the second, in the New menu)
		start: '/payments/customers',
		permissions: ['orders.payments.read', 'orders.payments.record'],
		entry: 'Record receipt',
		dialog: 'Record receipt',
		reads: []
	},
	{
		app: 'Stock',
		start: '/inventory/medicines',
		permissions: ['inventory.catalog.read', 'inventory.catalog.manage'],
		entry: 'Add medicine',
		dialog: 'Add a medicine',
		reads: [...CATALOG_LOOKUPS, get('inventory/products', EMPTY_STOCK_PAGE)]
	},
	{
		app: 'Purchase (Suppliers)',
		start: '/purchase/suppliers',
		permissions: ['purchase.suppliers.read', 'purchase.suppliers.manage'],
		entry: 'New supplier',
		dialog: 'New supplier',
		reads: [get('purchase/suppliers', NO_ROWS)]
	}
];

async function closeSheet(page: Page, dialog: string) {
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: dialog })).toBeHidden();
}

test.describe('?new=1 inside the app it opens', () => {
	for (const c of CASES) {
		test(`${c.app}: n and the New menu open the create on the same route`, async ({ page }) => {
			await page.setViewportSize({ width: 1280, height: 800 });
			await signInAsTier(page, { tier: 'tenant-user', permissions: c.permissions });
			await registerMocks(c.reads);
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
	test('a link with ?new=1 opens the create once; a reload does not reopen it', async ({
		page
	}) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['crm.leads.read', 'crm.leads.manage']
		});
		await registerMocks(LEADS);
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
