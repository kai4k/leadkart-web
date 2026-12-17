import { readFileSync } from 'node:fs';
import { read, utils, write } from 'xlsx';
import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, type MockFixture } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeTenantDto, TEST_TENANT_ID } from './helpers/fake-jwt';
import { expectScreenFits, expectScreenReachable, FIT_SCREENS } from './helpers/screens';
import { reviewTable } from './helpers/review-table';
import { CATALOG_LOOKUPS } from './helpers/stock-fixtures';
import { gstRatesSeeded, gstRatesSettingUp } from './helpers/gst-rate-fixtures';
import { fake } from '../support/fake/playwright';
import { BulkLandedRow, ImportCreditPreviewDto } from '../../src/lib/api/generated/openapi-zod';

/**
 * The company workbook import (importer Task 19): one v1 workbook, every sheet landed in link order through its kind's
 * bulk endpoint, as the CLI lands one: every dry run first, then the commits with the same chunks and imports. A
 * workbook that is not v1 is refused; a sheet with a known column twice is refused alone; a sheet that fails stops the
 * sheets that link to it; a dropped connection is retried with the same command id; the result workbook downloads.
 * The workbooks are built here with SheetJS; the mock stands for Go, and what the web sends is read from its call log.
 */

const PERMISSIONS = [
	'tenant.admin',
	'purchase.suppliers.read',
	'purchase.suppliers.import',
	'inventory.catalog.read',
	'inventory.catalog.import',
	'orders.payments.read',
	'crm.customers.import',
	'orders.customers.import'
];

/** Each kind's bulk route: a sheet lands as its kinds (Customers as two, Open bills as up to two). */
const PATHS = {
	suppliers: '/api/v1/purchase/suppliers/bulk',
	products: '/api/v1/inventory/products/bulk',
	customers: '/api/v1/crm/customers/bulk',
	accounts: '/api/v1/orders/customer-accounts/bulk',
	receivables: '/api/v1/orders/opening-receivables/bulk',
	payables: '/api/v1/purchase/opening-payables/bulk'
} as const;
const KIND_OF = Object.fromEntries(Object.entries(PATHS).map(([kind, path]) => [path, kind]));

const SUPPLIERS = [
	['Source key', 'Name'],
	['S1', 'Zen Labs'],
	['S2', 'Acme Pharma']
];
const PRODUCTS = [
	['Source key', 'Name', 'Contract manufacturer key'],
	['P1', 'Paracetamol 500', 'S1'],
	['P2', 'Cefixime 200', 'S2']
];
const CUSTOMERS = [
	['Source key', 'Name'],
	['C1', 'Om Medicals'],
	['C2', 'Sai Pharmacy']
];
const BILLS = [
	['Source key', 'Party kind', 'Party key', 'Entry', 'Bill number', 'Bill date', 'Open amount (₹)'],
	['OB1', 'Customer', 'C1', 'Bill', 'INV/1', '2025-03-01', '100'],
	['OB2', 'Supplier', 'S1', 'Bill', 'PB/1', '2025-03-02', '200']
];

/** A workbook of `sheets` (in this order) after its Read me, as the bytes a file input hands over. */
function workbook(sheets: Record<string, unknown[][]>, version: unknown = 1) {
	const wb = utils.book_new();
	const readMe = [
		['Workbook version', version],
		['Source system', 'MARG']
	];
	utils.book_append_sheet(wb, utils.aoa_to_sheet(readMe), 'Read me');
	for (const [name, rows] of Object.entries(sheets))
		utils.book_append_sheet(wb, utils.aoa_to_sheet(rows), name);
	return {
		name: 'company.xlsx',
		mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
		buffer: write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
	};
}

/** The four sheets, out of link order, and a reference sheet the importer ignores. */
const FULL = (products: unknown[][] = PRODUCTS) =>
	workbook({
		'Open bills': BILLS,
		Customers: CUSTOMERS,
		Products: products,
		Suppliers: SUPPLIERS,
		Lists: [['Kind'], ['Manufacturer']]
	});

/** Go's answer to a chunk of `n` rows (two): all land, unless `toFix` says which is still to fix. */
const answer = (path: string, toFix?: number, n = 2): MockFixture => ({
	method: 'POST',
	path,
	status: 200,
	headers: { 'cache-control': 'no-store' },
	echo: ['import_id'],
	body: {
		import_id: '00000000-0000-4000-8000-00000000f001',
		results: Array.from({ length: n }, (_, index) =>
			fake(BulkLandedRow, {
				index,
				source_key: `K${index}`,
				state: index === toFix ? 'to_fix' : 'created',
				...(index === toFix ? { id: undefined } : {}),
				missing_fields: [],
				reasons: index === toFix ? [{ code: 'required', field: 'name' }] : [],
				notes: []
			})
		)
	}
});

const ANSWERS = () => [
	answer(PATHS.suppliers, 1),
	answer(PATHS.products),
	answer(PATHS.customers),
	answer(PATHS.accounts),
	// one customer's bill, one supplier's
	answer(PATHS.receivables, undefined, 1),
	answer(PATHS.payables, undefined, 1)
];

type Body = { dry_run: boolean; import_id: string; rows: Array<Record<string, string>> };

const bulkCalls = async () =>
	(await listMockCalls())
		.filter((c) => c.method === 'POST' && KIND_OF[c.path])
		.map((c) => ({
			kind: KIND_OF[c.path]!,
			body: JSON.parse(c.body) as Body,
			commandId: c['x-command-id']
		}));

const order = (calls: Awaited<ReturnType<typeof bulkCalls>>) =>
	calls.map((c) => `${c.kind}:${c.body.dry_run ? 'dry' : 'commit'}`);

/** An import with nothing to apply: the credits the result offers are read, and none is proposed. */
const noCredits = (side: 'orders' | 'purchase'): MockFixture => ({
	method: 'GET',
	path: `/api/v1/${side}/imports*`,
	status: 200,
	body: fake(ImportCreditPreviewDto, {
		parties: [],
		totals: { parties: 0, credits: 0, bills_settled: 0, amount_paise: 0, credit_left_paise: 0 }
	})
});

async function openImport(page: Page, extra: MockFixture[] = []) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
	await registerMocks([noCredits('orders'), noCredits('purchase'), ...extra]);
	await page.goto('/settings/import');
	await page.waitForSelector('html[data-hydrated="true"]');
}

const upload = (page: Page, file: ReturnType<typeof workbook>) =>
	page.locator('input[type="file"]').setInputFiles(file);

const sheetRow = (page: Page, name: string) =>
	page.getByRole('row', { name: new RegExp(`^${name}\\b`) });

async function toDone(page: Page) {
	await page.getByRole('button', { name: 'Import', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Download the result' })).toBeVisible();
}

const PHONE = { width: 390, height: 844 };

test.describe('Company workbook: import a whole v1 workbook', () => {
	test.describe.configure({ mode: 'parallel' });

	test('every sheet lands in link order: the dry runs first, then the commits with the same imports', async ({
		page
	}) => {
		await openImport(page, ANSWERS());
		await expect(
			page.getByRole('heading', { level: 1, name: 'Import a company workbook' })
		).toBeVisible();
		await upload(page, FULL());
		await expect(sheetRow(page, 'Suppliers')).toContainText('Imports 2 rows');
		await expect(page.getByText('Sheet "Lists" is not a v1 sheet: ignored')).toBeVisible();
		await toDone(page);

		const calls = await bulkCalls();
		expect(order(calls)).toEqual([
			'suppliers:dry',
			'products:dry',
			'customers:dry',
			'accounts:dry',
			'receivables:dry',
			'payables:dry',
			'suppliers:commit',
			'products:commit',
			'customers:commit',
			'accounts:commit',
			'receivables:commit',
			'payables:commit'
		]);
		for (const kind of Object.keys(PATHS)) {
			const imports = new Set(calls.filter((c) => c.kind === kind).map((c) => c.body.import_id));
			expect(imports.size, `${kind}: one import for its dry run and its commit`).toBe(1);
		}
		// a dry run of a product assumes the suppliers that passed theirs (S2 is still to fix)
		expect(calls[1]!.body).toMatchObject({ assume_keys: { suppliers: ['S1'] } });
		expect(calls[6]!.body.rows).toEqual([
			{ source_key: 'S1', name: 'Zen Labs' },
			{ source_key: 'S2', name: 'Acme Pharma' }
		]);
		await expect(sheetRow(page, 'Suppliers')).toContainText('Imported');
		await expect(
			page.getByRole('link', { name: 'Open the Purchase Import inbox' })
		).toHaveAttribute('href', '/purchase/import-inbox');
	});

	test('book import: customers then accounts then bills, one import per kind, each linked to the kind it names', async ({
		page
	}) => {
		await openImport(page, ANSWERS());
		await upload(page, FULL());
		await toDone(page);

		const calls = await bulkCalls();
		const imports = new Set(calls.map((c) => c.body.import_id));
		expect(imports.size, 'six kinds, six imports').toBe(6);
		const dry = (kind: string) => calls.find((c) => c.kind === kind && c.body.dry_run)!.body;
		// an account names its customer by the same key; a customer's bill names the account; a supplier's bill the supplier
		expect(dry('accounts')).toMatchObject({ assume_keys: { customers: ['C1', 'C2'] } });
		expect(dry('receivables')).toMatchObject({ assume_keys: { customer_accounts: ['C1'] } });
		expect(dry('payables')).toMatchObject({ assume_keys: { suppliers: ['S1'] } });
		// the party kind only chose the route
		expect(dry('receivables').rows).toEqual([
			expect.not.objectContaining({ party_kind: expect.anything() })
		]);
		expect(dry('receivables').rows.map((r) => r.source_key)).toEqual(['OB1']);
		expect(dry('payables').rows.map((r) => r.source_key)).toEqual(['OB2']);
	});

	test('Review names the GST % values the company has no active rate for, before anything is sent', async ({
		page
	}) => {
		// the company's active rates: 18% only
		await openImport(page, CATALOG_LOOKUPS);
		await upload(
			page,
			workbook({
				Products: [
					['Source key', 'Name', 'GST %'],
					['P1', 'Paracetamol 500', '12'],
					['P2', 'Cefixime 200', '18']
				]
			})
		);
		await expect(page.getByTestId('import-unrated-gst')).toContainText('GST 12%:');
		expect(await bulkCalls()).toEqual([]);
	});

	test("while the company's GST rates are still being set up, Review shows the sheets and holds Import until a Refresh finds them", async ({
		page
	}) => {
		// Go has not seeded the new company's rates yet: version 0, none
		await openImport(page, [...CATALOG_LOOKUPS, gstRatesSettingUp()]);
		await upload(
			page,
			workbook({
				Products: [
					['Source key', 'Name', 'GST %'],
					['P1', 'Paracetamol 500', '5'],
					['P2', 'Cefixime 200', '18']
				]
			})
		);
		const settingUp = page.getByTestId('import-gst-setting-up');
		await expect(settingUp).toContainText(
			"Your company's GST rates are still being set up. Try again in a moment."
		);
		await expect(sheetRow(page, 'Products')).toBeVisible();
		const importButton = page.getByRole('button', { name: 'Import', exact: true });
		await expect(importButton).toBeDisabled();
		expect(await bulkCalls()).toEqual([]);

		await registerMocks([gstRatesSeeded()]);
		await settingUp.getByRole('button', { name: 'Refresh' }).click();
		await expect(settingUp).toBeHidden();
		await expect(importButton).toBeEnabled();
	});

	test('a workbook that is not version 1 is refused, and nothing is sent', async ({ page }) => {
		await openImport(page);
		await upload(page, workbook({ Suppliers: SUPPLIERS }, 2));
		await expect(
			page.getByText('This is a version 2 workbook. This importer reads version 1.')
		).toBeVisible();
		await expect(page.getByRole('table')).toHaveCount(0);
		expect(await bulkCalls()).toEqual([]);
	});

	test('a known column twice refuses only its sheet', async ({ page }) => {
		await openImport(page, ANSWERS());
		await upload(
			page,
			workbook({
				Suppliers: SUPPLIERS,
				Products: [
					['Source key', 'Name', 'Name'],
					['P1', 'Paracetamol', 'Paracetamol 500']
				],
				Customers: CUSTOMERS
			})
		);
		await expect(sheetRow(page, 'Products')).toContainText(
			'Refused: the column "Name" appears twice'
		);
		await toDone(page);
		expect(order(await bulkCalls())).toEqual([
			'suppliers:dry',
			'customers:dry',
			'accounts:dry',
			'suppliers:commit',
			'customers:commit',
			'accounts:commit'
		]);
	});

	test('a sheet that fails stops the sheets that link to it; the others land', async ({ page }) => {
		await openImport(page, [
			{ method: 'POST', path: PATHS.suppliers, status: 409, body: { error: 'import_conflict' } },
			answer(PATHS.products),
			answer(PATHS.customers),
			answer(PATHS.accounts),
			answer(PATHS.receivables, undefined, 1),
			answer(PATHS.payables, undefined, 1)
		]);
		await upload(page, FULL());
		await toDone(page);
		// Customers does not link to Suppliers: both its kinds land. Open bills: the bills owed by customers land too, the
		// bills owed to suppliers (they name a supplier) are the only rows left out
		expect(order(await bulkCalls())).toEqual([
			'suppliers:dry',
			'customers:dry',
			'accounts:dry',
			'receivables:dry',
			'customers:commit',
			'accounts:commit',
			'receivables:commit'
		]);
		await expect(sheetRow(page, 'Suppliers')).toContainText('Failed:');
		await expect(sheetRow(page, 'Products')).toContainText(
			'Not imported: Suppliers was not imported'
		);
		// created 1 (the customer's bill), incomplete 0, already there 0, to fix 1 (the supplier's bill, never sent)
		await expect(sheetRow(page, 'Open bills')).toHaveText(/Open bills1001Imported/);
		await expect(sheetRow(page, 'Customers')).toContainText('Imported');
	});

	test('a dropped connection is retried with the same command id: nothing is posted twice', async ({
		page
	}) => {
		await openImport(page, ANSWERS());
		let dropped = false;
		await page.route('**/api/v1/purchase/suppliers/bulk', async (route) => {
			const body = route.request().postDataJSON() as Body;
			if (body.dry_run || dropped) return route.continue();
			dropped = true;
			// Go takes the chunk; its answer is lost on the way back
			await route.fetch();
			await route.abort('connectionreset');
		});
		await upload(page, workbook({ Suppliers: SUPPLIERS, Customers: CUSTOMERS }));
		await page.getByRole('button', { name: 'Import', exact: true }).click();
		await expect(page.getByText(/Connection lost while importing/)).toBeVisible();
		await page.getByRole('button', { name: 'Try again' }).click();
		await expect(page.getByRole('button', { name: 'Download the result' })).toBeVisible();

		const commits = (await bulkCalls()).filter((c) => c.kind === 'suppliers' && !c.body.dry_run);
		expect(commits).toHaveLength(2);
		expect(commits[1]!.commandId).toBe(commits[0]!.commandId);
		expect(commits[1]!.body).toEqual(commits[0]!.body);
		expect(order(await bulkCalls()).slice(-1)).toEqual(['accounts:commit']);
	});

	test('the result workbook holds every source row with its state and reasons', async ({
		page
	}) => {
		await openImport(page, ANSWERS());
		await upload(page, workbook({ Suppliers: SUPPLIERS, Customers: CUSTOMERS }));
		await toDone(page);
		const [download] = await Promise.all([
			page.waitForEvent('download'),
			page.getByRole('button', { name: 'Download the result' }).click()
		]);
		expect(download.suggestedFilename()).toBe('company-result.xlsx');
		const wb = read(readFileSync((await download.path())!), { type: 'buffer' });
		expect(wb.SheetNames).toEqual(['Suppliers', 'Customers']);
		const rows = utils.sheet_to_json<string[]>(wb.Sheets.Suppliers!, { header: 1, defval: '' });
		expect(rows[0]![0]).toBe('LeadKart import of company.xlsx: what each row became');
		expect(rows[1]).toEqual([
			'Source row',
			'Source key',
			'Name',
			'LeadKart state',
			'Reasons',
			'Missing fields',
			'Notes from LeadKart',
			'Importer warnings',
			'LeadKart id'
		]);
		expect(rows[2]!.slice(0, 4)).toEqual([2, 'S1', 'Zen Labs', 'created']);
		expect(rows[3]!.slice(0, 5)).toEqual([3, 'S2', 'Acme Pharma', 'to fix', 'Name is required.']);
	});

	test('Review and Done fit from the floor up; at 1280 x 768 the table shows 3 sheets whole', async ({
		page
	}) => {
		await page.setViewportSize(FIT_SCREENS[0]);
		// the GST tray is up on Review (a 12% the company has no rate for): the table still fits beside it
		await openImport(page, [...ANSWERS(), ...CATALOG_LOOKUPS]);
		await upload(page, FULL(PRODUCTS.map((row, i) => [...row, i === 0 ? 'GST %' : '12'])));
		await expect(page.getByTestId('import-unrated-gst')).toContainText('GST 12%:');
		const check = async (step: string, target: () => ReturnType<Page['getByRole']>) => {
			for (const screen of FIT_SCREENS) {
				await test.step(`${step}: ${screen.name}`, async () => {
					await page.setViewportSize(screen);
					await expectScreenFits(page, target());
					if (screen !== FIT_SCREENS[0]) return;
					const table = await reviewTable(page);
					expect(table.head, 'the header row is whole in the table').toBe(true);
					// the table is the step's one scroller: at the floor it shows 3 of the 4 sheets whole (the wizard's bar is 2)
					expect(table.rows, 'sheets whole in the table at the floor').toBeGreaterThanOrEqual(3);
				});
			}
		};
		await check('Review', () => page.getByRole('button', { name: 'Import', exact: true }));
		await page.setViewportSize(FIT_SCREENS[0]);
		await toDone(page);
		await check('Done', () => page.getByRole('button', { name: 'Download the result' }));
	});

	test('on a phone the page scrolls: Review and Done are reachable, the table whole', async ({
		page
	}) => {
		await page.setViewportSize(PHONE);
		await openImport(page, ANSWERS());
		await upload(page, FULL());
		const importButton = page.getByRole('button', { name: 'Import', exact: true });
		await expectScreenReachable(page, importButton);
		expect((await reviewTable(page)).head).toBe(true);
		await importButton.scrollIntoViewIfNeeded();
		await toDone(page);
		await expectScreenReachable(page, page.getByRole('button', { name: 'Download the result' }));
		expect((await reviewTable(page)).head).toBe(true);
	});

	test('a company member without any import permission is not let in, and Go is not asked', async ({
		page
	}) => {
		await signInAsTier(page, { tier: 'tenant-user', permissions: ['purchase.suppliers.read'] });
		await page.goto('/settings/import');
		await page.waitForURL(/\/home$/);
		expect(await bulkCalls()).toEqual([]);
	});

	test('a member with some of the import permissions: the sheets they may not import are read, not sent', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['purchase.suppliers.import', 'crm.customers.import', 'orders.customers.import']
		});
		await registerMocks(ANSWERS());
		await page.goto('/settings/import');
		await page.waitForSelector('html[data-hydrated="true"]');
		await upload(
			page,
			workbook({
				Suppliers: SUPPLIERS,
				Products: PRODUCTS,
				Batches: [
					['Source key', 'Product key', 'Batch number'],
					['B1', 'P1', 'X1']
				],
				Customers: CUSTOMERS,
				'Open bills': BILLS
			})
		);
		await expect(sheetRow(page, 'Products')).toContainText(
			"Not imported: you can't import medicines"
		);
		await expect(sheetRow(page, 'Batches')).toContainText("Not imported: you can't import batches");
		await expect(sheetRow(page, 'Suppliers')).toContainText('Imports 2 rows');
		await toDone(page);
		expect(order(await bulkCalls())).toEqual([
			'suppliers:dry',
			'customers:dry',
			'accounts:dry',
			'receivables:dry',
			'payables:dry',
			'suppliers:commit',
			'customers:commit',
			'accounts:commit',
			'receivables:commit',
			'payables:commit'
		]);
		// Settings is not theirs to open: the page goes back Home
		await expect(
			page.locator('[data-shell="screen"]').getByRole('link', { name: 'Home', exact: true })
		).toHaveAttribute('href', '/home');
	});

	test('Settings leads to it with an import permission, and not without', async ({ page }) => {
		const tenant = {
			method: 'GET' as const,
			path: `/api/v1/tenants/${TEST_TENANT_ID}`,
			status: 200,
			body: fakeTenantDto({ id: TEST_TENANT_ID, display_name: 'Acme' })
		};
		const entry = page.getByRole('link', { name: 'Import a workbook' });
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['identity.tenants.view', 'orders.customers.import']
		});
		await registerMocks([tenant]);
		await page.goto('/settings/tenant/profile');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(entry).toHaveAttribute('href', '/settings/import');
		await entry.click();
		await expect(
			page.getByRole('heading', { level: 1, name: 'Import a company workbook' })
		).toBeVisible();

		await signInAsTier(page, { tier: 'tenant-user', permissions: ['identity.tenants.view'] });
		await registerMocks([tenant]);
		await page.goto('/settings/tenant/profile');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByRole('heading', { level: 1, name: 'Acme' })).toBeVisible();
		await expect(entry).toHaveCount(0);
	});

	// Task 19 review N4: on a phone the header's one action wraps under the title, whole on screen, above the sections
	test('on a phone, Import a workbook sits in the page header under the title, above the sections', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['identity.tenants.view', 'orders.customers.import']
		});
		await registerMocks([
			{
				method: 'GET',
				path: `/api/v1/tenants/${TEST_TENANT_ID}`,
				status: 200,
				body: fakeTenantDto({ id: TEST_TENANT_ID, display_name: 'Acme' })
			}
		]);
		await page.goto('/settings/tenant/profile');
		await page.waitForSelector('html[data-hydrated="true"]');

		const header = page.locator('[data-page-heading]');
		const title = header.getByRole('heading', { level: 1, name: 'Acme' });
		const entry = header.getByRole('link', { name: 'Import a workbook' });
		const sections = page.getByRole('navigation', { name: 'Tenant settings sections' });
		await expect(entry).toBeVisible();
		const [h, t, e, s] = await Promise.all(
			[header, title, entry, sections].map(async (l) => (await l.boundingBox())!)
		);
		// in the header, whole on the phone's width
		expect(e.x).toBeGreaterThanOrEqual(h.x);
		expect(e.x + e.width).toBeLessThanOrEqual(Math.min(h.x + h.width, 390) + 0.5);
		expect(e.y + e.height).toBeLessThanOrEqual(h.y + h.height + 0.5);
		// on its own line under the title, at the header's start; above the sections
		expect(e.y).toBeGreaterThanOrEqual(t.y + t.height);
		expect(e.x).toBeCloseTo(h.x, 0);
		expect(e.y + e.height).toBeLessThanOrEqual(s.y);
	});
});
