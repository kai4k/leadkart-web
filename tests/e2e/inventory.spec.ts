import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, resetMock, type MockFixture } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { settleForScan } from './helpers/settle';
import { FIT_SCREENS } from './helpers/screens';
import {
	ACTOR_ID,
	EMPTY_STOCK_PAGE,
	GST_12_ID,
	SCHEDULE_H_ID,
	STOCK_MANAGE,
	STOCK_READ,
	stockBatch,
	stockId,
	stockMovement,
	stockProduct
} from './helpers/stock-fixtures';

/**
 * Stock (/inventory/{view}/{id?}): Go's keyset product list with the views as Go filters, one medicine beside the list
 * with its batches in FEFO order and its ledger, and the writes (create, edit, make inactive, add a batch, change a
 * batch's stock). Every fixture is a Go contract answer except the product-wide ledger (C-5, drafted, not served yet).
 *
 *   Views:   Medicines `status=active`, Running low `low_stock=true`, Sell within 90 days `expiring_within_days=90`,
 *            Held back `quarantined=true`, Inactive `status=inactive`
 *   Gate:    without `inventory.catalog.manage` / `inventory.stock.manage` no write is offered; without stock read
 *            the medicine opens on its facts (no batch tab, no batch read)
 *   Fit:     no scroll of the screen from 1280 x 585 up
 */

const P1 = 1;
const B1 = 11;
const NAV = 'Stock views';

const GST = {
	policy_version: 3,
	items: [
		{
			id: GST_12_ID,
			rate_bps: 1200,
			label: '12%',
			confirmed_by: 'Asha Rao',
			confirmed_on: '2026-04-01',
			active: true
		}
	]
};
const SCHEDULES = {
	policy_version: 3,
	mode: 'optional',
	items: [{ id: SCHEDULE_H_ID, label: 'Schedule H', active: true }]
};
const CATEGORIES = { items: [{ category: 'Analgesic' }, { category: 'Antibiotic' }] };

const listOf = (...items: unknown[]) => ({ items, has_more: false });

async function open(page: Page, path: string, permissions = STOCK_MANAGE) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

const productMocks = (n = P1, over: Record<string, unknown> = {}): MockFixture[] => [
	{
		method: 'GET',
		path: `/api/v1/inventory/products/${stockId(n)}`,
		status: 200,
		body: stockProduct(n, over)
	},
	{
		method: 'GET',
		path: `/api/v1/inventory/products/${stockId(n)}/fefo-batches`,
		status: 200,
		body: { items: [stockBatch(B1, n)] }
	}
];

test.describe('Stock: the list and its views', () => {
	test.beforeEach(async () => resetMock());

	test('/inventory opens the medicines; a row opens its medicine beside the list', async ({
		page
	}) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/inventory/products',
				status: 200,
				body: listOf(
					stockProduct(1),
					stockProduct(2, { name: 'Azee 250', sku: 'AZE-250', stock_on_hand: 1150 })
				)
			},
			...productMocks()
		]);
		await open(page, '/inventory');
		await expect(page).toHaveURL(/\/inventory\/medicines$/);
		const list = page.getByTestId('products-list');
		await expect(list.getByText('Paracip 500')).toBeVisible();
		await expect(list.getByText('Running low')).toBeVisible(); // 1,150 on hand, reorder level 2,000
		await list.getByRole('link', { name: /Paracip 500/ }).click();
		await expect(page).toHaveURL(new RegExp(`/inventory/medicines/${stockId(P1)}$`));
		await expect(page.getByTestId('product-title')).toHaveText('Paracip 500');
		await expect(page.getByText('PCM-2211')).toBeVisible(); // the first batch to sell
		const read = (await listMockCalls()).find((c) => c.path === '/api/v1/inventory/products');
		expect(new URLSearchParams(read!.query).get('status')).toBe('active');
	});

	test('each view is a Go filter, never a filter in the browser', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE }
		]);
		await open(page, '/inventory/low');
		await expect(page.getByText('Nothing is running low')).toBeVisible();
		await page
			.getByRole('navigation', { name: NAV })
			.getByRole('link', { name: 'Sell within 90 days' })
			.click();
		await expect(page.getByText('Nothing is expiring soon')).toBeVisible();
		await page
			.getByRole('navigation', { name: NAV })
			.getByRole('link', { name: 'Held back' })
			.click();
		await expect(page).toHaveURL(/\/inventory\/held$/);
		await expect(page.getByText('Nothing is held back')).toBeVisible();
		await page
			.getByRole('navigation', { name: NAV })
			.getByRole('link', { name: 'Inactive' })
			.click();
		await expect(page.getByText('No inactive medicines')).toBeVisible();
		const reads = (await listMockCalls())
			.filter((c) => c.path === '/api/v1/inventory/products')
			.map((c) => Object.fromEntries(new URLSearchParams(c.query)));
		expect(reads).toContainEqual(expect.objectContaining({ status: 'active', low_stock: 'true' }));
		expect(reads).toContainEqual(
			expect.objectContaining({ status: 'active', expiring_within_days: '90' })
		);
		expect(reads).toContainEqual(
			expect.objectContaining({ status: 'active', quarantined: 'true' })
		);
		expect(reads).toContainEqual(expect.objectContaining({ status: 'inactive' }));
	});

	test('a search reaches Go as `search`, and a bogus view is the not-found page', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE }
		]);
		await open(page, '/inventory/medicines');
		await page.getByRole('searchbox', { name: 'Search medicines' }).fill('para');
		await expect(page.getByText('No medicine matches')).toBeVisible();
		// what was typed is page state, never the address bar
		expect(new URL(page.url()).search).toBe('');
		const read = (await listMockCalls()).filter((c) => c.path === '/api/v1/inventory/products');
		expect(read.some((c) => new URLSearchParams(c.query).get('search') === 'para')).toBe(true);
		const response = await page.goto('/inventory/everything');
		expect(response?.status()).toBe(404);
	});

	test('a medicine outside the company is the not-found state', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			{
				method: 'GET',
				path: `/api/v1/inventory/products/${stockId(9)}`,
				status: 404,
				body: { error: 'not_found' }
			}
		]);
		await open(page, `/inventory/medicines/${stockId(9)}`);
		await expect(page.getByText('This medicine is no longer available to you.')).toBeVisible();
	});
});

test.describe('Stock: a medicine', () => {
	test.beforeEach(async () => resetMock());

	test('batches are in the order they are sold, and all batches is its own read', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			...productMocks(),
			{
				method: 'GET',
				path: `/api/v1/inventory/products/${stockId(P1)}/batches`,
				status: 200,
				body: listOf(stockBatch(B1, P1), stockBatch(12, P1, { batch_number: 'PCM-2301' }))
			}
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`);
		const detail = page.getByTestId('product-detail');
		await expect(detail.getByText('PCM-2211')).toBeVisible();
		await expect(detail.getByText('Sep 2027')).toBeVisible();
		await detail.getByRole('tab', { name: 'All batches' }).click();
		await expect(detail.getByText('PCM-2301')).toBeVisible();
		await detail.getByLabel('Include batches past their last sale day').click();
		await expect
			.poll(async () =>
				(await listMockCalls()).some(
					(c) =>
						c.path.endsWith('/batches') &&
						new URLSearchParams(c.query).get('include_expired') === 'true'
				)
			)
			.toBe(true);
	});

	test('the ledger of the medicine names the batch and who did it', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			...productMocks(),
			{
				method: 'GET',
				path: `/api/v1/inventory/products/${stockId(P1)}/movements`,
				status: 200,
				body: listOf({
					...stockMovement(20, B1, P1, { type: 'write_off', quantity: 20, reason: 'Water damage' }),
					batch_number: 'PCM-2211'
				})
			},
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: ACTOR_ID, display_name: 'Suresh Yadav', is_active: true }] }
			}
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`);
		await page.getByRole('tab', { name: 'Ledger' }).click();
		await expect(page.getByText('Written off')).toBeVisible();
		await expect(page.getByText('−20')).toBeVisible();
		await expect(page.getByText(/Water damage · Suresh Yadav/)).toBeVisible();
	});

	test('a batch lists its own history from its menu', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			...productMocks(),
			{
				method: 'GET',
				path: `/api/v1/inventory/batches/${stockId(B1)}/movements`,
				status: 200,
				body: listOf(stockMovement(21, B1, P1))
			},
			// who moved the stock, named from one names read
			{
				method: 'GET',
				path: '/api/v1/users/names',
				status: 200,
				body: { names: [{ id: ACTOR_ID, display_name: 'Suresh Yadav', is_active: true }] }
			}
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`);
		await page.getByRole('button', { name: /Actions for batch PCM-2211/ }).click();
		await page.getByRole('menuitem', { name: 'Stock history' }).click();
		await expect(page.getByRole('dialog').getByText('Opening stock')).toBeVisible();
	});
});

test.describe('Stock: writes', () => {
	test.beforeEach(async () => resetMock());

	test('add a medicine: the GST rate is picked, rupees go as paise, and the new medicine opens', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			{ method: 'GET', path: '/api/v1/company/gst-rates', status: 200, body: GST },
			{
				method: 'GET',
				path: '/api/v1/company/drug-schedule-classes',
				status: 200,
				body: SCHEDULES
			},
			{
				method: 'GET',
				path: '/api/v1/inventory/product-categories',
				status: 200,
				body: CATEGORIES
			},
			{
				method: 'POST',
				path: '/api/v1/inventory/products',
				status: 201,
				body: { product_id: stockId(2) }
			},
			...productMocks(2, { name: 'Azee 250', sku: 'AZE-250' })
		]);
		await open(page, '/inventory/medicines');
		await page.getByRole('button', { name: 'Add medicine' }).click();
		const sheet = page.getByRole('dialog', { name: 'Add a medicine' });
		await sheet.getByLabel('SKU').fill('AZE-250');
		await sheet.getByLabel('Dosage form').fill('Tablet');
		await sheet.getByLabel('Pack size').fill('1 x 6');
		await sheet.getByLabel('HSN code').fill('30042019');
		await sheet.getByLabel('Medicine name').fill('Azee 250');
		await sheet.getByLabel('GST rate').selectOption(GST_12_ID);
		await sheet.getByLabel('Sale rate per pack').fill('45.50');
		await sheet.getByRole('button', { name: 'Add medicine' }).click();
		await expect(page).toHaveURL(new RegExp(`/inventory/medicines/${stockId(2)}$`));
		const sent = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path === '/api/v1/inventory/products'
		);
		expect(JSON.parse(sent!.body)).toMatchObject({
			sku: 'AZE-250',
			hsn_code: '30042019',
			gst_rate_id: GST_12_ID,
			default_sale_rate_paise: 4550
		});
	});

	test('a SKU used by an inactive medicine is said in words', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			{ method: 'GET', path: '/api/v1/company/gst-rates', status: 200, body: GST },
			{
				method: 'GET',
				path: '/api/v1/company/drug-schedule-classes',
				status: 200,
				body: SCHEDULES
			},
			{
				method: 'GET',
				path: '/api/v1/inventory/product-categories',
				status: 200,
				body: CATEGORIES
			},
			{
				method: 'POST',
				path: '/api/v1/inventory/products',
				status: 409,
				body: { error: 'product_sku_taken_by_inactive' }
			}
		]);
		await open(page, '/inventory/medicines');
		await page.getByRole('button', { name: 'Add medicine' }).click();
		const sheet = page.getByRole('dialog', { name: 'Add a medicine' });
		await sheet.getByLabel('SKU').fill('OLD-1');
		await sheet.getByLabel('Dosage form').fill('Tablet');
		await sheet.getByLabel('Pack size').fill('1 x 6');
		await sheet.getByLabel('HSN code').fill('3004');
		await sheet.getByLabel('Medicine name').fill('Old one');
		await sheet.getByLabel('GST rate').selectOption(GST_12_ID);
		await sheet.getByRole('button', { name: 'Add medicine' }).click();
		await expect(sheet.getByText('A deleted product used this SKU. Pick another.')).toBeVisible();
	});

	test('edit shows what is fixed and sends only what Go takes; the answer fills the page', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			{ method: 'GET', path: '/api/v1/company/gst-rates', status: 200, body: GST },
			{
				method: 'GET',
				path: '/api/v1/company/drug-schedule-classes',
				status: 200,
				body: SCHEDULES
			},
			{
				method: 'GET',
				path: '/api/v1/inventory/product-categories',
				status: 200,
				body: CATEGORIES
			},
			...productMocks(),
			{
				method: 'PATCH',
				path: `/api/v1/inventory/products/${stockId(P1)}`,
				status: 200,
				body: stockProduct(P1, { name: 'Paracip 650' })
			}
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`);
		await page.getByRole('button', { name: 'Edit' }).click();
		const sheet = page.getByRole('dialog', { name: /Edit Paracip 500/ });
		await expect(sheet.getByText('30049099')).toBeVisible(); // the HSN code is shown, not asked for
		await sheet.getByLabel('Medicine name').fill('Paracip 650');
		await sheet.getByRole('button', { name: 'Save' }).click();
		await expect(page.getByTestId('product-title')).toHaveText('Paracip 650');
		const sent = (await listMockCalls()).find((c) => c.method === 'PATCH');
		const body = JSON.parse(sent!.body);
		expect(body.name).toBe('Paracip 650');
		for (const fixed of ['sku', 'hsn_code', 'dosage_form', 'pack_size'])
			expect(body, fixed).not.toHaveProperty(fixed);
	});

	test('make inactive asks first, and the answer is the inactive medicine', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			...productMocks(),
			{
				method: 'POST',
				path: `/api/v1/inventory/products/${stockId(P1)}/deactivate`,
				status: 200,
				body: stockProduct(P1, { is_active: false })
			}
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`);
		await page.getByRole('button', { name: 'Make inactive' }).click();
		await page.getByRole('alertdialog').getByRole('button', { name: 'Make inactive' }).click();
		await expect(page.getByRole('button', { name: 'Make active again' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Add batch' })).toHaveCount(0);
	});

	test('add a batch: the printed month and rupees become Go fields, opening stock goes with it', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			...productMocks(),
			{
				method: 'POST',
				path: `/api/v1/inventory/products/${stockId(P1)}/batches`,
				status: 201,
				body: { batch_id: stockId(12), warnings: [] }
			}
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`);
		await page.getByRole('button', { name: 'Add batch' }).click();
		const sheet = page.getByRole('dialog', { name: /Add a batch of Paracip 500/ });
		await sheet.getByLabel('Batch number').fill('PCM-2305');
		// the date field is typed day / month / year into its segments (the label also names them and the calendar)
		// (the sheet's one date field: "Manufactured on"; the printed expiry is a typed month)
		await sheet
			.locator('[data-slot="date-field-input"]')
			.locator('[data-segment]:not([data-segment="literal"])')
			.first()
			.click();
		await page.keyboard.type('01032026');
		await sheet.getByLabel('Expiry (as printed)').fill('09/2027');
		await sheet.getByLabel('Manufacturing licence number').fill('HP/MNB/2019/0457');
		await sheet.getByLabel('MRP per pack').fill('52');
		await sheet.getByLabel('Purchase price per pack').fill('31.25');
		await sheet.getByLabel('Opening stock').fill('1240');
		await sheet.getByRole('button', { name: 'Add batch' }).click();
		await expect(sheet).toBeHidden();
		const sent = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path.endsWith('/batches')
		);
		expect(JSON.parse(sent!.body)).toMatchObject({
			batch_number: 'PCM-2305',
			// the start of 1 March in India
			manufacture_date: '2026-02-28T18:30:00.000Z',
			expiry_month: '2027-09',
			mrp_paise: 5200,
			purchase_price_paise: 3125,
			initial_quantity: 1240
		});
	});

	test('write off held stock: it is a movement of the batch, with a reason', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			{
				method: 'GET',
				path: `/api/v1/inventory/products/${stockId(P1)}`,
				status: 200,
				body: stockProduct(P1, { stock_quarantined: 150 })
			},
			{
				method: 'GET',
				path: `/api/v1/inventory/products/${stockId(P1)}/fefo-batches`,
				status: 200,
				body: {
					items: [stockBatch(B1, P1, { quantity_quarantined: 150, quantity_available: 1050 })]
				}
			},
			{
				method: 'POST',
				path: `/api/v1/inventory/batches/${stockId(B1)}/movements`,
				status: 201,
				body: {
					movement_id: stockId(30),
					quantity_on_hand_after: 1220,
					quantity_quarantined_after: 130,
					warnings: []
				}
			}
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`);
		await page.getByRole('button', { name: /Actions for batch PCM-2211/ }).click();
		await page.getByRole('menuitem', { name: 'Change stock' }).click();
		const dialog = page.getByRole('dialog', { name: /Change the stock of batch PCM-2211/ });
		await dialog.getByLabel('What happened').selectOption('write_off');
		await dialog.getByLabel('Packs').fill('20');
		await dialog.getByLabel('Why').fill('Water damage in the godown');
		await dialog.getByRole('button', { name: 'Save change' }).click();
		await expect(dialog).toBeHidden();
		const sent = (await listMockCalls()).find(
			(c) => c.method === 'POST' && c.path.endsWith('/movements')
		);
		expect(JSON.parse(sent!.body)).toEqual({
			type: 'write_off',
			quantity: 20,
			reason: 'Water damage in the godown'
		});
	});

	test("Go's refusal of a movement is said in words and the dialog stays open", async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			...productMocks(),
			{
				method: 'POST',
				path: `/api/v1/inventory/batches/${stockId(B1)}/movements`,
				status: 409,
				body: { error: 'insufficient_stock' }
			}
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`);
		await page.getByRole('button', { name: /Actions for batch PCM-2211/ }).click();
		await page.getByRole('menuitem', { name: 'Change stock' }).click();
		const dialog = page.getByRole('dialog', { name: /Change the stock of batch PCM-2211/ });
		await dialog.getByLabel('What happened').selectOption('outbound');
		await dialog.getByLabel('Packs').fill('900');
		await dialog.getByLabel('Why').fill('Sample to a distributor');
		await dialog.getByRole('button', { name: 'Save change' }).click();
		await expect(dialog.getByText('There is not enough stock for this change.')).toBeVisible();
	});

	test('without the manage permissions no write is offered', async ({ page }) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			...productMocks()
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`, STOCK_READ);
		await expect(page.getByTestId('product-detail')).toBeVisible();
		await expect(
			page.getByRole('button', { name: /^(Add medicine|Add batch|Edit|Make inactive)$/ })
		).toHaveCount(0);
		await page.getByRole('button', { name: /Actions for batch PCM-2211/ }).click();
		await expect(page.getByRole('menuitem', { name: 'Change stock' })).toHaveCount(0);
		await expect(page.getByRole('menuitem', { name: 'Stock history' })).toBeVisible();
	});

	test('a catalog-only reader opens a medicine on its facts, and no batch is read', async ({
		page
	}) => {
		await registerMocks([
			{ method: 'GET', path: '/api/v1/inventory/products', status: 200, body: EMPTY_STOCK_PAGE },
			...productMocks()
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`, ['inventory.catalog.read']);
		await expect(page.getByTestId('product-title')).toHaveText('Paracip 500');
		await expect(page.getByRole('tab')).toHaveCount(0);
		await expect(page.getByRole('alert')).toHaveCount(0);
		const reads = (await listMockCalls()).map((c) => c.path);
		expect(reads.some((p) => p.includes('/batches') || p.includes('/movements'))).toBe(false);
	});
});

test.describe('Stock: accessibility and fit', () => {
	test('the list with a medicine open has no critical or serious violations', async ({ page }) => {
		await resetMock();
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/inventory/products',
				status: 200,
				body: listOf(stockProduct(1))
			},
			...productMocks()
		]);
		await open(page, `/inventory/medicines/${stockId(P1)}`);
		await expect(page.getByTestId('product-detail')).toBeVisible();
		await settleForScan(page);
		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
			.analyze();
		const blocking = results.violations.filter(
			(v) => v.impact === 'critical' || v.impact === 'serious'
		);
		expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
	});

	for (const screen of FIT_SCREENS) {
		test(`${screen.name}: the screen does not scroll`, async ({ page }) => {
			await resetMock();
			await registerMocks([
				{
					method: 'GET',
					path: '/api/v1/inventory/products',
					status: 200,
					body: listOf(
						...Array.from({ length: 30 }, (_, i) => stockProduct(i + 1, { sku: `PCM-${i + 1}` }))
					)
				},
				...productMocks()
			]);
			await page.setViewportSize({ width: screen.width, height: screen.height });
			await open(page, `/inventory/medicines/${stockId(P1)}`);
			await expect(page.getByTestId('product-detail')).toBeVisible();
			const m = await page.evaluate(() => {
				const s = document.querySelector('[data-shell="screen"]')!;
				return {
					scroll: s.scrollHeight,
					client: s.clientHeight,
					inline: s.scrollWidth - s.clientWidth
				};
			});
			expect(m.scroll, 'screen scrollHeight').toBeLessThanOrEqual(m.client);
			expect(m.inline, 'no sideways scroll').toBeLessThanOrEqual(0);
		});
	}
});
