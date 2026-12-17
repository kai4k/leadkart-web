import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, type MockFixture } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { expectScreenFits, expectScreenReachable, FIT_SCREENS } from './helpers/screens';
import { reviewTable } from './helpers/review-table';
import { CATALOG_LOOKUPS } from './helpers/stock-fixtures';
import { gstRatesSeeded, gstRatesSettingUp } from './helpers/gst-rate-fixtures';
import { fake } from '../support/fake/playwright';
import {
	ApplyImportCreditsResponse,
	BulkLandedRow,
	ImportCreditPreviewDto
} from '../../src/lib/api/generated/openapi-zod';
import {
	exampleCells,
	sheetHeaders,
	WORKBOOK_SHEETS,
	type WorkbookSheetKey
} from '../../src/lib/features/imports/workbook/sheets';

/**
 * The workbook sheets' import pages (importer Task 18): suppliers in Purchase, medicines and batches in Stock,
 * customers and open bills in Payments, each the import wizard over the sheet's v1 sheet. A sheet lands as its kinds
 * (conformance design 4.2.4): Customers as customers (CRM) then their accounts (Orders), Open bills as customer bills
 * (Orders) and supplier bills (Purchase), each kind at its own module's bulk route. A v1 sheet's headers are
 * recognised; Review dry-runs every row through the kind's bulk endpoint, and Go answers each row one of four states;
 * Approve sends every row (a row still to fix is held in the app's Import inbox); Done counts each state and links the
 * inbox and Complete your data. The mock stands for Go; what the web sends is read back from the call log.
 */

const PERMISSIONS = [
	'tenant.admin',
	'purchase.suppliers.read',
	'purchase.suppliers.import',
	'inventory.catalog.read',
	'inventory.catalog.import',
	'orders.payments.read',
	'orders.payments.record',
	'purchase.payments.read',
	'purchase.payments.record',
	'crm.customers.import',
	'orders.customers.import'
];

const PAGES = [
	{
		kind: 'suppliers',
		path: '/purchase/import/suppliers',
		title: 'Import suppliers',
		template: 'suppliers.xlsx'
	},
	{
		kind: 'products',
		path: '/inventory/import/medicines',
		title: 'Import medicines',
		template: 'medicines.xlsx'
	},
	{
		kind: 'batches',
		path: '/inventory/import/batches',
		title: 'Import batches',
		template: 'batches.xlsx'
	},
	{
		kind: 'customers',
		path: '/payments/import/customers',
		title: 'Import customers',
		template: 'customers.xlsx'
	},
	{
		kind: 'open_bills',
		path: '/payments/import/open-bills',
		title: 'Import open bills',
		template: 'open-bills.xlsx'
	}
] as const satisfies ReadonlyArray<{ kind: WorkbookSheetKey; [k: string]: string }>;

type Body = {
	dry_run: boolean;
	import_id: string;
	file_name: string;
	last_chunk: boolean;
	rows: Array<Record<string, string>>;
};

/** A CSV of `headers` and `rows`; a cell holding a comma is quoted. */
function csvFile(name: string, headers: string[], rows: string[][]) {
	const cell = (value: string) => (value.includes(',') ? `"${value}"` : value);
	const text = [headers, ...rows].map((row) => row.map(cell).join(',')).join('\n');
	return { name, mimeType: 'text/csv', buffer: Buffer.from(text, 'utf8') };
}

const answer = (path: string, results: unknown[]): MockFixture => ({
	method: 'POST',
	path,
	status: 200,
	headers: { 'cache-control': 'no-store' },
	// Go answers with the import the chunk names
	echo: ['import_id'],
	body: { import_id: '00000000-0000-4000-8000-00000000f001', results }
});

const bulkCalls = async (path: string) =>
	(await listMockCalls())
		.filter((c) => c.method === 'POST' && c.path === path)
		.map((c) => ({ body: JSON.parse(c.body) as Body, commandId: c['x-command-id'] }));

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

async function openImport(
	page: Page,
	path: string,
	extra: MockFixture[] = [],
	// a test that names the orders side's credits itself (a wildcard fixture registered first wins)
	defaults: MockFixture[] = [noCredits('orders'), noCredits('purchase')]
) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
	await registerMocks([
		{ method: 'GET', path: '/api/v1/imports', status: 200, body: { imports: [], has_more: false } },
		...defaults,
		...extra
	]);
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

/** The number on one of Done's cards. */
const card = (page: Page, label: string) =>
	page
		.locator('dl', { has: page.getByText(label, { exact: true }) })
		.locator('dd')
		.first();

const summary = (page: Page) => page.getByText(/^[\d,]+ rows? · /).first();

const BATCHES = '/api/v1/inventory/batches/bulk';
const BATCH_HEADERS = ['Source key', 'Product key', 'Batch number', 'Expiry (YYYY-MM)', 'MRP (₹)'];
const BATCH_ROWS = [
	['B1', 'P1', 'PCM1', '2027-04', '₹1,250.50'],
	['B2', 'P1', 'PCM2', '', '30'],
	['B3', 'P2', 'CFX1', '2026-10', '118'],
	['B4', 'P9', 'ZZZ1', '2026-10', '40']
];
/** Go's answer on the four batches: one of each state (built in a test: the faker seeds by test). */
const batchAnswer = () => [
	fake(BulkLandedRow, {
		index: 0,
		source_key: 'B1',
		state: 'created',
		missing_fields: [],
		reasons: [],
		notes: []
	}),
	fake(BulkLandedRow, {
		index: 1,
		source_key: 'B2',
		state: 'incomplete',
		missing_fields: [{ field: 'expiry_date', blocks: ['selling'] }],
		reasons: [],
		notes: []
	}),
	fake(BulkLandedRow, {
		index: 2,
		source_key: 'B3',
		state: 'already_there',
		missing_fields: [],
		reasons: [],
		notes: []
	}),
	fake(BulkLandedRow, {
		index: 3,
		source_key: 'B4',
		state: 'to_fix',
		id: undefined,
		missing_fields: [],
		reasons: [{ code: 'waiting_for', field: 'product_key' }],
		notes: []
	})
];

/** A v1 sheet of `n` rows: every column filled from the template's first example, each row its own source key. */
function sheetFile(kind: WorkbookSheetKey, n: number) {
	const sheet = WORKBOOK_SHEETS[kind];
	const key = sheet.columns.findIndex((c) => c.member === 'source_key');
	const example = exampleCells(sheet)[0]!;
	const rows = Array.from({ length: n }, (_, i) =>
		example.map((cell, c) => (c === key ? `K${i + 1}` : cell))
	);
	return csvFile(`${kind}.csv`, sheetHeaders(sheet), rows);
}

/**
 * Go's answer on `n` rows of a kind, its rows at their tallest: the first lands with a note on a value, the second is
 * still to fix, the third lands incomplete (Missing: …), the rest land whole.
 */
function mixedAnswer(kind: WorkbookSheetKey, n: number) {
	const [, first, second] = WORKBOOK_SHEETS[kind].columns.map((c) => c.member);
	return Array.from({ length: n }, (_, index) =>
		fake(BulkLandedRow, {
			index,
			source_key: `K${index + 1}`,
			state: index === 1 ? 'to_fix' : index === 2 ? 'incomplete' : 'created',
			...(index === 1 ? { id: undefined } : {}),
			reasons: index === 1 ? [{ code: 'required', field: first! }] : [],
			notes: index === 0 ? [{ field: first!, code: 'invalid', original: 'x' }] : [],
			missing_fields: index === 2 ? [{ field: second!, blocks: ['selling'] }] : []
		})
	);
}

/** Upload `file` on a kind's page and come to Review (through Values when the sheet has a fixed list). */
async function toReview(page: Page, file: ReturnType<typeof csvFile>) {
	await page.locator('input[type="file"]').setInputFiles(file);
	const check = page.getByRole('button', { name: 'Check rows' });
	await expect(summary(page).or(check)).toBeVisible();
	if (await check.isVisible()) await check.click();
	await expect(summary(page)).toBeVisible();
}

const PHONE = { width: 390, height: 844 };

test.describe('Workbook kinds: import one kind from a file', () => {
	test.describe.configure({ mode: 'parallel' });

	for (const { path, title, template } of PAGES)
		test(`${path} opens the ${title.toLowerCase()} wizard with its template`, async ({ page }) => {
			await openImport(page, path);
			await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
			await expect(page.getByRole('link', { name: 'Download the template' })).toHaveAttribute(
				'href',
				`/import-templates/${template}`
			);
		});

	test('batches: every row lands in its state; Done links the inbox and Complete your data', async ({
		page
	}) => {
		await openImport(page, '/inventory/import/batches', [answer(BATCHES, batchAnswer())]);
		// a v1 sheet with no fixed list: straight to Review
		await page
			.locator('input[type="file"]')
			.setInputFiles(csvFile('batches.csv', BATCH_HEADERS, BATCH_ROWS));
		await expect(summary(page)).toHaveText('4 rows · 3 ready · 1 needs a fix');
		await expect(page.getByRole('row', { name: /Row 3\b/ })).toContainText('Missing: Expiry.');

		await page.getByRole('button', { name: 'Approve 4' }).click();
		await expect(card(page, 'Created')).toHaveText('1');
		await expect(card(page, 'Incomplete')).toHaveText('1');
		await expect(card(page, 'Already there')).toHaveText('1');
		await expect(card(page, 'To fix')).toHaveText('1');
		await expect(page.getByRole('link', { name: 'Open the Stock Import inbox' })).toHaveAttribute(
			'href',
			'/inventory/import-inbox'
		);
		await expect(page.getByRole('link', { name: 'Complete your data' })).toHaveAttribute(
			'href',
			'/home/complete-your-data'
		);

		const calls = await bulkCalls(BATCHES);
		expect(calls.map((c) => c.body.dry_run)).toEqual([true, false]);
		const [dryRun, commit] = calls;
		expect(commit!.body.import_id).toBe(dryRun!.body.import_id);
		expect(commit!.body.last_chunk).toBe(true);
		// the row still to fix is sent too: Go holds it in the Import inbox
		expect(commit!.body.rows.map((r) => r.source_key)).toEqual(['B1', 'B2', 'B3', 'B4']);
		// money as Go reads it; an empty cell is no member
		expect(commit!.body.rows[0]).toEqual({
			source_key: 'B1',
			product_key: 'P1',
			batch_number: 'PCM1',
			expiry: '2027-04',
			mrp: '1250.50'
		});
		expect(commit!.body.rows[1]).not.toHaveProperty('expiry');
		expect(commit!.commandId).toMatch(/^[0-9a-f-]{36}$/);
		expect(commit!.commandId).not.toBe(dryRun!.commandId);
	});

	test('suppliers: a fixed list is matched on Values and sent as the list spells it', async ({
		page
	}) => {
		const SUPPLIERS = '/api/v1/purchase/suppliers/bulk';
		await openImport(page, '/purchase/import/suppliers', [
			answer(SUPPLIERS, [
				fake(BulkLandedRow, {
					index: 0,
					source_key: 'S1',
					state: 'created',
					missing_fields: [],
					reasons: [],
					notes: []
				})
			])
		]);
		await page
			.locator('input[type="file"]')
			.setInputFiles(
				csvFile(
					'suppliers.csv',
					['Source key', 'Name', 'Kind'],
					[['S1', 'Zenlabs', 'manufacturer']]
				)
			);
		await page.getByRole('button', { name: 'Check rows' }).click();
		await expect(summary(page)).toHaveText('1 row · 1 ready · 0 need a fix');
		await page.getByRole('button', { name: 'Approve 1' }).click();
		await expect(card(page, 'Created')).toHaveText('1');
		// nothing to fix, nothing incomplete: no link to either
		await expect(page.getByRole('link', { name: 'Open the Stock Import inbox' })).toHaveCount(0);
		const [, commit] = await bulkCalls(SUPPLIERS);
		expect(commit!.body.rows).toEqual([
			{ source_key: 'S1', name: 'Zenlabs', kind: 'Manufacturer' }
		]);
	});

	test('medicines: Review names the GST % values the company has no active rate for', async ({
		page
	}) => {
		const PRODUCTS = '/api/v1/inventory/products/bulk';
		const landed = (index: number) =>
			fake(BulkLandedRow, {
				index,
				source_key: `P${index + 1}`,
				state: 'created',
				missing_fields: [],
				reasons: [],
				notes: []
			});
		await openImport(page, '/inventory/import/medicines', [
			// the company's active rates: 18% only
			...CATALOG_LOOKUPS,
			answer(PRODUCTS, [landed(0), landed(1), landed(2), landed(3)])
		]);
		await toReview(
			page,
			csvFile(
				'medicines.csv',
				['Source key', 'Name', 'GST %'],
				[
					['P1', 'Paracetamol', '12'],
					['P2', 'Cefixime', '18'],
					['P3', 'Insulin', '28'],
					['P4', 'Cough syrup', '12']
				]
			)
		);
		const tray = page.getByTestId('import-unrated-gst');
		await expect(tray).toContainText('GST 12% and 28%');
		await expect(tray).not.toContainText('18%');
		// the way to the company's rates, for a caller who may open them (tenant.admin)
		await expect(tray.getByRole('link', { name: 'Manage GST rates' })).toHaveAttribute(
			'href',
			'/settings/tenant/gst-rates'
		);
	});

	test("medicines: while the company's GST rates are still being set up, Review shows the dry run and holds Approve until a Refresh finds them", async ({
		page
	}) => {
		const PRODUCTS = '/api/v1/inventory/products/bulk';
		const landed = (index: number) =>
			fake(BulkLandedRow, {
				index,
				source_key: `P${index + 1}`,
				state: 'created',
				missing_fields: [],
				reasons: [],
				notes: []
			});
		await openImport(page, '/inventory/import/medicines', [
			...CATALOG_LOOKUPS,
			// Go has not seeded the new company's rates yet: version 0, none
			gstRatesSettingUp(),
			answer(PRODUCTS, [landed(0), landed(1)])
		]);
		await toReview(
			page,
			csvFile(
				'medicines.csv',
				['Source key', 'Name', 'GST %'],
				[
					['P1', 'Paracetamol', '5'],
					['P2', 'Cefixime', '18']
				]
			)
		);
		const settingUp = page.getByTestId('import-gst-setting-up');
		await expect(settingUp).toContainText(
			"Your company's GST rates are still being set up. Try again in a moment."
		);
		// the dry run still shows: both rows are read and ready
		await expect(summary(page)).toContainText('2 ready');
		const approve = page.getByRole('button', { name: /^Approve/ });
		await expect(approve).toBeDisabled();

		// the seed lands: a Refresh reads the four slabs and Approve is offered
		await registerMocks([gstRatesSeeded()]);
		await settingUp.getByRole('button', { name: 'Refresh' }).click();
		await expect(settingUp).toBeHidden();
		await expect(page.getByTestId('import-unrated-gst')).toBeHidden();
		await expect(approve).toBeEnabled();
	});

	test("an app's two import pages switch in the header", async ({ page }) => {
		await openImport(page, '/inventory/import/medicines');
		const imports = page.getByRole('navigation', { name: 'Stock imports' });
		await imports.getByRole('link', { name: 'Batches' }).click();
		await expect(page).toHaveURL(/\/inventory\/import\/batches$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Import batches' })).toBeVisible();
	});

	test('the Upload step fits from the floor up', async ({ page }) => {
		await page.setViewportSize(FIT_SCREENS[0]);
		await openImport(page, '/payments/import/open-bills');
		for (const screen of FIT_SCREENS) {
			await test.step(screen.name, async () => {
				await page.setViewportSize(screen);
				await expectScreenFits(page, page.getByRole('button', { name: 'Next' }));
			});
		}
	});

	for (const { kind, path } of PAGES)
		test(`${kind}: Review fits from the floor up; at 1280 x 768 the table shows its header and 2 rows whole`, async ({
			page
		}) => {
			await page.setViewportSize(FIT_SCREENS[0]);
			await openImport(page, path, [
				// the company has 18% only: the medicines' template rate (5%) brings Review's GST warning, at its tallest
				...CATALOG_LOOKUPS,
				// a sheet lands as each of its kinds: one answer per kind's path
				...WORKBOOK_SHEETS[kind].kinds.map((route) =>
					answer(`/api${route.path}`, mixedAnswer(kind, 12))
				)
			]);
			await toReview(page, sheetFile(kind, 12));
			await expect(summary(page)).toHaveText('12 rows · 11 ready · 1 needs a fix');
			for (const screen of FIT_SCREENS) {
				await test.step(screen.name, async () => {
					await page.setViewportSize(screen);
					await expectScreenFits(page, page.getByRole('row', { name: /Row 3\b/ }));
					if (screen !== FIT_SCREENS[0]) return;
					const table = await reviewTable(page);
					expect(table.head, 'the header row is whole in the table').toBe(true);
					expect(table.rows, 'rows whole in the table at the floor').toBeGreaterThanOrEqual(2);
				});
			}
		});

	test('batches: Done fits from the floor up', async ({ page }) => {
		await page.setViewportSize(FIT_SCREENS[0]);
		await openImport(page, '/inventory/import/batches', [
			answer(BATCHES, mixedAnswer('batches', 12))
		]);
		await toReview(page, sheetFile('batches', 12));
		await page.getByRole('button', { name: 'Approve 12' }).click();
		await expect(card(page, 'To fix')).toHaveText('1');
		for (const screen of FIT_SCREENS) {
			await test.step(screen.name, async () => {
				await page.setViewportSize(screen);
				await expectScreenFits(page, page.getByRole('link', { name: 'Complete your data' }));
			});
		}
	});

	test('on a phone the page scrolls: Review keeps its header and 3 rows whole, and Done is reachable', async ({
		page
	}) => {
		await page.setViewportSize(PHONE);
		await openImport(page, '/inventory/import/batches', [
			answer(BATCHES, mixedAnswer('batches', 12))
		]);
		await toReview(page, sheetFile('batches', 12));
		await expectScreenReachable(page, page.getByRole('row', { name: /Row 3\b/ }));
		const table = await reviewTable(page);
		expect(table.head, 'the header row is in the table').toBe(true);
		expect(table.rows, 'rows whole in the table, unsqueezed').toBeGreaterThanOrEqual(3);
		const scrolls = await page.evaluate(() => {
			const s = document.querySelector('[data-shell="screen"]')!;
			return s.scrollHeight - s.clientHeight;
		});
		expect(scrolls, 'the screen scrolls instead of squeezing the sheet').toBeGreaterThan(0);

		const approve = page.getByRole('button', { name: 'Approve 12' });
		await approve.scrollIntoViewIfNeeded();
		await approve.click();
		await expect(card(page, 'To fix')).toHaveText('1');
		await expectScreenReachable(page, page.getByRole('link', { name: 'Complete your data' }));
	});

	test('customers: every row lands as a customer, then its account; the account carries only the credit terms', async ({
		page
	}) => {
		const CUSTOMERS = '/api/v1/crm/customers/bulk';
		const ACCOUNTS = '/api/v1/orders/customer-accounts/bulk';
		const landed = fake(BulkLandedRow, {
			index: 0,
			source_key: 'C1',
			state: 'created',
			missing_fields: [],
			reasons: [],
			notes: []
		});
		await openImport(page, '/payments/import/customers', [
			answer(CUSTOMERS, [landed]),
			answer(ACCOUNTS, [landed])
		]);
		await toReview(
			page,
			csvFile(
				'customers.csv',
				['Source key', 'Name', 'Credit limit (₹)', 'Terms (days)'],
				[['C1', 'Sharma Medicals', '50000', '30']]
			)
		);
		await page.getByRole('button', { name: 'Approve 1' }).click();
		await expect(card(page, 'Created')).toHaveText('1');

		const customers = await bulkCalls(CUSTOMERS);
		const accounts = await bulkCalls(ACCOUNTS);
		expect(customers.map((c) => c.body.dry_run)).toEqual([true, false]);
		expect(accounts.map((c) => c.body.dry_run)).toEqual([true, false]);
		expect(customers[1]!.body.rows).toEqual([{ source_key: 'C1', name: 'Sharma Medicals' }]);
		expect(accounts[1]!.body.rows).toEqual([
			{ source_key: 'C1', credit_limit: '50000', terms_days: '30' }
		]);
		// one import per kind: each its own id and command id
		expect(accounts[1]!.body.import_id).not.toBe(customers[1]!.body.import_id);
		expect(accounts[1]!.commandId).not.toBe(customers[1]!.commandId);
		// the account needs the customer to exist, which the dry run assumes
		expect(accounts[0]!.body).toMatchObject({ assume_keys: { customers: ['C1'] } });
	});

	// lane OW: a customer names its owner by mobile or email; lane DR: one phone is one customer, a repeat lands without it
	test('customers: the owner columns travel; Review says an owner no member has yet, and a phone another customer keeps', async ({
		page
	}) => {
		const CUSTOMERS = '/api/v1/crm/customers/bulk';
		const ACCOUNTS = '/api/v1/orders/customer-accounts/bulk';
		const row = (index: number, extra: Partial<ReturnType<typeof BulkLandedRow.parse>>) =>
			fake(BulkLandedRow, {
				index,
				source_key: `C${index + 1}`,
				state: 'incomplete',
				reasons: [],
				...extra
			});
		await openImport(page, '/payments/import/customers', [
			answer(CUSTOMERS, [
				row(0, {
					missing_fields: [{ field: 'owner', blocks: [] }],
					notes: [{ field: 'owner_mobile', code: 'no_member', original: '****0001' }]
				}),
				row(1, {
					missing_fields: [{ field: 'phone', blocks: ['calling'] }],
					notes: [
						{
							field: 'phone',
							code: 'phone_shared_blanked',
							original: '98765 00009',
							ref: { kind: 'customers', source_key: 'C1' }
						}
					]
				})
			]),
			answer(ACCOUNTS, [row(0, { state: 'created' }), row(1, { state: 'created' })])
		]);
		await toReview(
			page,
			csvFile(
				'customers.csv',
				['Source key', 'Name', 'Mobile', 'Owner mobile', 'Owner email'],
				[
					['C1', 'Sharma Medicals', '98765 00009', '98765 00001', ''],
					['C2', 'Gupta Pharma', '98765 00009', '', 'arjun.patel@example.com']
				]
			)
		);
		await expect(summary(page)).toHaveText('2 rows · 2 ready · 0 need a fix');
		await expect(
			page.getByText(
				'Owner mobile ****0001 matches no team member yet; adding a member with this mobile assigns this customer.'
			)
		).toBeVisible();
		await expect(
			page.getByText('This phone is already on another customer, so it was left empty here.')
		).toBeVisible();
		const [dry] = await bulkCalls(CUSTOMERS);
		expect(dry!.body.rows.map((r) => [r.owner_mobile, r.owner_email])).toEqual([
			['98765 00001', undefined],
			[undefined, 'arjun.patel@example.com']
		]);
	});

	test("open bills: supplier rows go to Purchase's opening payables, customer rows to Orders' receivables", async ({
		page
	}) => {
		const RECEIVABLES = '/api/v1/orders/opening-receivables/bulk';
		const PAYABLES = '/api/v1/purchase/opening-payables/bulk';
		const landed = (key: string) =>
			fake(BulkLandedRow, {
				index: 0,
				source_key: key,
				state: 'created',
				missing_fields: [],
				reasons: [],
				notes: []
			});
		await openImport(page, '/payments/import/open-bills', [
			answer(RECEIVABLES, [landed('OB1')]),
			answer(PAYABLES, [landed('OB2')])
		]);
		await toReview(
			page,
			csvFile(
				'open-bills.csv',
				['Source key', 'Party kind', 'Party key', 'Bill number', 'Bill date', 'Open amount (₹)'],
				[
					['OB1', 'Customer', 'C1', 'INV/1', '2025-02-14', '100'],
					['OB2', 'Supplier', 'S1', 'PUR/1', '2025-02-15', '200']
				]
			)
		);
		await page.getByRole('button', { name: 'Approve 2' }).click();
		await expect(card(page, 'Created')).toHaveText('2');

		// the result asks Go what applying the import's credits would do, once for each side, and offers nothing
		await expect
			.poll(
				async () =>
					(await listMockCalls()).filter((c) => c.path.endsWith('/credit-application-proposals'))
						.length
			)
			.toBe(2);
		await expect(page.getByRole('button', { name: /Apply oldest first/ })).toHaveCount(0);

		const [, receivable] = await bulkCalls(RECEIVABLES);
		const [, payable] = await bulkCalls(PAYABLES);
		expect(receivable!.body.rows.map((r) => r.source_key)).toEqual(['OB1']);
		expect(payable!.body.rows.map((r) => r.source_key)).toEqual(['OB2']);
		// the party kind only chose the route: neither kind's row carries it
		expect(receivable!.body.rows[0]).not.toHaveProperty('party_kind');
		expect(payable!.body.rows[0]).not.toHaveProperty('party_kind');
	});

	test('open bills: the credits of customers are applied oldest first in one confirmed run that follows the next fingerprint', async ({
		page
	}) => {
		const IMPORTS = '/api/v1/orders/imports*';
		const party = (n: number, name: string) => ({
			party_id: `00000000-0000-4000-8000-00000000010${n}`,
			party_name: name,
			amount_paise: 60_000,
			credit_left_paise: 0,
			lines: [
				fake(ImportCreditPreviewDto.shape.parties.element.shape.lines.element, {
					source_number: '',
					target_number: `OB${n}`,
					target_due_on: '2025-03-01',
					amount_paise: 60_000
				})
			]
		});
		await openImport(
			page,
			'/payments/import/open-bills',
			[
				answer('/api/v1/orders/opening-receivables/bulk', [
					fake(BulkLandedRow, {
						index: 0,
						source_key: 'OB1',
						state: 'created',
						missing_fields: [],
						reasons: [],
						notes: []
					})
				]),
				{
					method: 'GET',
					path: IMPORTS,
					status: 200,
					body: fake(ImportCreditPreviewDto, {
						fingerprint: 'fp-1',
						totals: {
							parties: 2,
							credits: 2,
							bills_settled: 2,
							amount_paise: 120_000,
							credit_left_paise: 5_000
						},
						parties: [party(1, 'Sharma Medicals'), party(2, 'Gupta Pharma')]
					})
				},
				// the first confirm answers with one party left; the next, the fallback, finishes (a wildcard registered first answers first)
				{
					method: 'POST',
					path: IMPORTS,
					times: 1,
					status: 200,
					body: fake(ApplyImportCreditsResponse, {
						applied_parties: 1,
						applications: 1,
						amount_paise: 60_000,
						skipped: [],
						remaining_parties: 1,
						next_fingerprint: 'fp-2'
					})
				},
				{
					method: 'POST',
					path: IMPORTS,
					status: 200,
					body: fake(ApplyImportCreditsResponse, {
						applied_parties: 1,
						applications: 1,
						amount_paise: 60_000,
						skipped: [],
						remaining_parties: undefined,
						next_fingerprint: undefined
					})
				}
			],
			[noCredits('purchase')]
		);
		await toReview(
			page,
			csvFile(
				'open-bills.csv',
				['Source key', 'Party kind', 'Party key', 'Bill number', 'Bill date', 'Open amount (₹)'],
				[['OB1', 'Customer', 'C1', 'INV/1', '2025-02-14', '100']]
			)
		);
		await page.getByRole('button', { name: /Approve 1/ }).click();
		await page.getByRole('button', { name: /Customers: Apply oldest first/ }).click();
		const sheet = page.getByRole('dialog', { name: 'Apply credits oldest first' });
		await expect(sheet).toContainText(
			'₹1,200.00 of credit on 2 bills of 2 customers. ₹50.00 stays on account.'
		);
		await expect(sheet).toContainText('Sharma Medicals');
		await sheet.getByRole('button', { name: 'Apply to 2 customers' }).click();
		await expect(sheet).toContainText('Applied ₹1,200.00 for 2 customers.');
		const confirms = (await listMockCalls()).filter(
			(c) => c.method === 'POST' && c.path.endsWith('/credit-applications')
		);
		expect(confirms.map((c) => JSON.parse(c.body).fingerprint)).toEqual(['fp-1', 'fp-2']);
		expect(confirms[0]!['x-command-id']).toBeTruthy();
		expect(confirms[0]!['x-command-id']).not.toBe(confirms[1]!['x-command-id']);
	});

	test('the customers import needs both customers and accounts: crm alone does not open it', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['orders.payments.read', 'crm.customers.import']
		});
		await page.goto('/payments/import/customers');
		await page.waitForURL(/\/home$/);
		const calls = await listMockCalls();
		expect(calls.filter((c) => c.path.startsWith('/api/v1/imports'))).toHaveLength(0);
	});

	test('the customers import needs the customers permission too: orders alone does not open it', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['orders.payments.read', 'orders.customers.import']
		});
		await page.goto('/payments/import/customers');
		await page.waitForURL(/\/home$/);
		const calls = await listMockCalls();
		expect(calls.filter((c) => c.path.startsWith('/api/v1/imports'))).toHaveLength(0);
	});

	test('without the import permission the page is not opened and Go is not asked', async ({
		page
	}) => {
		await signInAsTier(page, {
			tier: 'tenant-user',
			permissions: ['orders.payments.read', 'inventory.catalog.read']
		});
		await page.goto('/payments/import/customers');
		await page.waitForURL(/\/home$/);
		const calls = await listMockCalls();
		expect(calls.filter((c) => c.path.startsWith('/api/v1/imports'))).toHaveLength(0);
	});
});
