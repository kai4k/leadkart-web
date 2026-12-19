import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { DATA_GAPS } from './helpers/completeness-fixtures';
import { SCREEN_SAMPLES } from './helpers/screens';
import { CATALOG_LOOKUPS, EMPTY_STOCK_PAGE, stockId, stockProduct } from './helpers/stock-fixtures';
import { fake } from '../support/fake/index.ts';
import { fakeLead, fakePage } from '../support/fake/playwright.ts';
import { DataCompleteness } from '../../src/lib/api/generated/openapi-zod.ts';

/**
 * "Complete your data" (workbook importer Task 14): what the company's records miss after an import and what that
 * blocks, read from Go's `GET /data-completeness` (gate `home.data_completeness.view`).
 *
 *   Home:   the owner board's card leads with what stops work, and opens the page
 *   Page:   the company's gaps, each field some records miss (in Go's order), the rows waiting in an Import inbox;
 *           a line opens the list its number counts (`?missing=`), and Go is asked for exactly those rows
 *   Record: a medicine an import left without an HSN code names the gap and what it blocks, and its edit asks for it
 *   Fit:    the page's sheet does not scroll the screen from 1280 x 768 up; below, every control is reachable
 */

async function ownerWithGaps(page: Page) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: ['tenant.admin'] });
	await registerMocks([
		{ method: 'GET', path: '/api/v1/data-completeness', status: 200, body: DATA_GAPS }
	]);
}

test.describe('Complete your data', () => {
	test('the owner Home card leads with what stops work and opens the page', async ({ page }) => {
		await ownerWithGaps(page);
		await page.goto('/home');
		const card = page.locator('[data-widget="data_completeness"]');
		await expect(card).toContainText('Your company has no GSTIN');
		await expect(card).toContainText('14 products have no HSN');
		await card.getByRole('link', { name: /View all/ }).click();
		await expect(page).toHaveURL(/\/home\/complete-your-data$/);
		await expect(page.getByRole('heading', { name: 'Complete your data', level: 1 })).toBeVisible();
	});

	test('the page lists every gap, and a line opens exactly the records it counts', async ({
		page
	}) => {
		await ownerWithGaps(page);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/inventory/products',
				query: { missing: 'hsn_code' },
				status: 200,
				body: {
					items: [stockProduct(1, { hsn_code: null })],
					has_more: false,
					sort: 'created:desc'
				}
			},
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE }
		]);
		await page.goto('/home/complete-your-data');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByRole('region', { name: 'Your company' })).toContainText(
			'blocks quoting, invoicing and buying'
		);
		const records = page.getByRole('region', { name: 'Your records' });
		// a gap that blocks nothing is listed without alarm
		await expect(records).toContainText('3 customers have no PIN code');
		await expect(page.getByRole('region', { name: 'Waiting in an Import inbox' })).toContainText(
			'2 products wait in the Import inbox'
		);
		// the page is one sheet of trays; a gap that stops work ends in its chip, one that blocks nothing has none
		await expect(page.getByTestId('completeness-sheet')).toHaveClass(/material-sheet/);
		await expect(page.getByRole('region', { name: 'Your company' })).toHaveClass(/material-tray/);
		const hsn = records.locator('li', { hasText: '14 products have no HSN' });
		await expect(hsn.locator('[data-part="amount"]')).toHaveText('Blocks work');
		const pin = records.locator('li', { hasText: '3 customers have no PIN code' });
		await expect(pin.locator('[data-part="amount"]')).toHaveCount(0);

		await records.getByRole('link', { name: /14 products have no HSN/ }).click();
		await expect(page).toHaveURL(/\/inventory\/medicines\?missing=hsn_code/);
		await expect(page.getByText(stockProduct(1).name).first()).toBeVisible();
		const asked = (await listMockCalls()).filter((c) => c.path === '/api/v1/inventory/products');
		expect(asked.some((c) => new URLSearchParams(c.query).get('missing') === 'hsn_code')).toBe(
			true
		);
	});

	// lane OW: an imported customer whose Owner mobile or email matched no member yet misses its owner
	test('customers without an owner are a line that opens them, unassigned, in Leads', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-admin',
			permissions: ['tenant.admin', 'crm.leads.read', 'crm.leads.manage']
		});
		const unowned = fakeLead(
			{ contact_name: 'Shree Medicos', stage: 'converted', assignee_membership_id: undefined },
			{ seed: 'unowned-customer' }
		);
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/data-completeness',
				status: 200,
				body: fake(
					DataCompleteness,
					{
						kinds: [{ kind: 'customer', total: 40, incomplete: 2 }],
						fields: [{ kind: 'customer', field: 'owner', records: 2, blocks: [] }],
						to_fix: [],
						company: { missing: [] }
					},
					{ seed: 'owner-gap' }
				)
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				status: 200,
				body: fakePage(() => unowned, 0, { sort: 'created:desc' })
			},
			{
				method: 'GET',
				path: '/api/v1/crm/leads',
				query: { missing: 'owner' },
				status: 200,
				body: fakePage(() => unowned, 1, { sort: 'created:desc' })
			}
		]);
		await page.goto('/home/complete-your-data');
		await page.waitForSelector('html[data-hydrated="true"]');
		const records = page.getByRole('region', { name: 'Your records' });
		await records.getByRole('link', { name: /2 customers have no owner/ }).click();
		await expect(page).toHaveURL(/\/leads\/all\?missing=owner/);
		const row = page.getByTestId('leads-list').getByRole('link', { name: /^Shree Medicos/ });
		await expect(row).toContainText('Unassigned');
		const asked = (await listMockCalls()).filter((c) => c.path === '/api/v1/crm/leads');
		expect(asked.some((c) => new URLSearchParams(c.query).get('missing') === 'owner')).toBe(true);
	});

	test('a medicine without an HSN code names the gap, and its edit asks for it once', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['inventory.catalog.read', 'inventory.catalog.manage']
		});
		const product = stockProduct(1, {
			hsn_code: null,
			missing_fields: [{ field: 'hsn_code', blocks: ['quoting', 'invoicing'] }]
		});
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/inventory/products/${stockId(1)}`,
				status: 200,
				body: product
			},
			{
				method: 'GET',
				path: '/api/v1/inventory/products',
				status: 200,
				body: { items: [product], has_more: false, sort: 'created:desc' }
			},
			...CATALOG_LOOKUPS
		]);
		await page.goto(`/inventory/medicines/${stockId(1)}`);
		await page.waitForSelector('html[data-hydrated="true"]');
		const gaps = page.getByTestId('missing-fields');
		await expect(gaps).toContainText('HSN');
		await expect(gaps).toContainText('blocks quoting and invoicing');
		await gaps.getByRole('button', { name: 'Fill in' }).click();
		await expect(page.getByRole('textbox', { name: /HSN code/ })).toBeVisible();
	});
});

test.describe('Complete your data: screen fit', () => {
	for (const screen of SCREEN_SAMPLES) {
		test(`${screen.name}: ${screen.promise}`, async ({ page }) => {
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await ownerWithGaps(page);
			await page.goto('/home/complete-your-data');
			await page.waitForSelector('html[data-hydrated="true"]');
			// every group on the sheet, the inbox last: the sheet scrolls inside itself, never the screen
			await screen.expectScreen(
				page,
				page.getByRole('region', { name: 'Waiting in an Import inbox' })
			);
		});
	}
});
