import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, resetMock } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { BulkProductsResponse } from '../../src/lib/api/generated/openapi-zod';
import { fake } from '../support/fake/playwright';
import { CATALOG_LOOKUPS, STOCK_MANAGE, stockId, stockProduct } from './helpers/stock-fixtures';

/**
 * The medicines list on the shared list frame: Go's filters and sorts, the register, and bulk deactivate behind a
 * confirm.
 */

const PRODUCTS = '/api/v1/inventory/products';

const listOf = (sort: string) => ({
	items: [stockProduct(1), stockProduct(2, { name: 'Azee 250', sku: 'AZE-250' })],
	has_more: false,
	sort
});

async function open(page: Page, path: string) {
	await signInAsTier(page, { tier: 'tenant-user', permissions: STOCK_MANAGE });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

const listCalls = async () =>
	(await listMockCalls())
		.filter((c) => c.method === 'GET' && c.path === PRODUCTS)
		.map((c) => new URLSearchParams(c.query));

test.describe('Stock list', () => {
	test.beforeEach(async () => {
		await resetMock();
		await registerMocks([
			...CATALOG_LOOKUPS,
			{ method: 'GET', path: PRODUCTS, status: 200, body: listOf('created:desc') },
			{
				method: 'GET',
				path: PRODUCTS,
				query: { sort: 'on_hand:desc' },
				status: 200,
				body: listOf('on_hand:desc')
			}
		]);
	});

	test('filters and sort from the URL reach Go', async ({ page }) => {
		await open(
			page,
			'/inventory/medicines?category=Analgesic&own_brand=true&hsn=3004&sort=on_hand:desc'
		);
		await expect(page.getByTestId('products-list').getByText('Azee 250')).toBeVisible();
		await expect.poll(async () => (await listCalls()).length).toBeGreaterThan(0);
		const sent = (await listCalls()).at(-1)!;
		expect(sent.getAll('category')).toEqual(['Analgesic']);
		expect(sent.get('own_brand')).toBe('true');
		expect(sent.get('hsn')).toBe('3004');
		expect(sent.get('sort')).toBe('on_hand:desc');
		await expect(page.getByRole('button', { name: /Stock high to low/ })).toBeVisible();
	});

	test('the register shows the loaded medicines in columns, each opening its medicine', async ({
		page
	}) => {
		const opened = `${PRODUCTS}/${stockId(2)}`;
		await registerMocks([
			{ method: 'GET', path: opened, status: 200, body: stockProduct(2) },
			{ method: 'GET', path: `${opened}/fefo-batches`, status: 200, body: { items: [] } }
		]);
		await open(page, '/inventory/medicines');
		await page.getByRole('radio', { name: 'Register' }).click();
		const register = page.locator('[data-slot="list-register"]');
		await expect(register.getByRole('link', { name: 'AZE-250' })).toBeVisible();
		await register.getByRole('link', { name: 'AZE-250' }).click();
		await expect(page).toHaveURL(new RegExp(`/inventory/medicines/${stockId(2)}$`));
	});

	test('bulk deactivate asks first, sends the ticked medicines and keeps the skipped ticked', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'POST',
				path: `${PRODUCTS}/deactivations`,
				status: 200,
				body: fake(BulkProductsResponse, {
					changed: 1,
					skipped: [{ product_id: stockId(2), code: 'internal_error' }]
				})
			}
		]);
		await open(page, '/inventory/medicines');
		const list = page.getByTestId('products-list');
		for (const box of await list.getByRole('checkbox').all()) await box.click();
		await page.getByRole('button', { name: 'Deactivate' }).click();
		const confirm = page.getByRole('alertdialog');
		await expect(confirm).toContainText('Deactivate these medicines?');
		expect(
			(await listMockCalls()).filter((c) => c.path === `${PRODUCTS}/deactivations`)
		).toHaveLength(0);
		await confirm.getByRole('button', { name: 'Deactivate' }).click();
		await expect(page.getByText('1 deactivated, 1 skipped (1 failed, try again)')).toBeVisible();
		const [call] = (await listMockCalls()).filter((c) => c.path === `${PRODUCTS}/deactivations`);
		expect(JSON.parse(call!.body).product_ids.sort()).toEqual([stockId(1), stockId(2)]);
		expect(call!['x-command-id']).toBeTruthy();
		await expect(list.getByRole('checkbox', { checked: true })).toHaveCount(1);
	});
});
