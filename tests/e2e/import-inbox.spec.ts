import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, resetMock, type MockFixture } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { fakeInboxRow } from '../support/fake/playwright';

/**
 * The Import inbox (workbook importer, Go Task 11): the rows a workbook import could not land, in the app that imports
 * their kind. Stock's inbox holds products and batches; a batch whose product is held waits for it. Fixing the product
 * (Edit, then Save and retry) is a PATCH of the row and a retry in the kind's owning module (the product's
 * `/inventory/products/bulk/retry`, with an `X-Command-Id`); Go lands the batch that waited with it a moment later,
 * and the row leaves the open list. Dismiss closes a row with a reason, kept under Dismissed. The mock stands for Go;
 * what the web sends is read back from the call log.
 *
 *   Gate: the inbox is a Stock view only for `inventory.catalog.import`
 */

const PRODUCT_ID = '00000000-0000-4000-8000-0000000f0001';
const BATCH_ID = '00000000-0000-4000-8000-0000000f0002';
const TWIN_ID = '00000000-0000-4000-8000-0000000f0003';
const INBOX = '/api/v1/imports/inbox';
const PRODUCT_RETRY = '/api/v1/inventory/products/bulk/retry';
const BATCH_RETRY = '/api/v1/inventory/batches/bulk/retry';
/** the batch as a row that waits for the product names it (its status added per case) */
const BATCH_REF = { id: BATCH_ID, kind: 'batches', source_key: 'B1' } as const;
const PERMISSIONS = ['inventory.catalog.read', 'inventory.catalog.import'];

const product = (over: Record<string, unknown> = {}) =>
	fakeInboxRow({
		id: PRODUCT_ID,
		kind: 'products',
		source_key: 'P9',
		status: 'open',
		version: 2,
		payload: { source_key: 'P9', name: 'Paracetamol 500', sku: 'PCM-500' },
		reasons: [{ code: 'clashes_with', field: 'sku' }],
		waiting_children: [{ ...BATCH_REF, status: 'open' }],
		...over
	});

const batch = (over: Record<string, unknown> = {}) =>
	fakeInboxRow({
		id: BATCH_ID,
		kind: 'batches',
		source_key: 'B1',
		status: 'open',
		payload: { source_key: 'B1', product_key: 'P9', batch_number: 'BN-001' },
		reasons: [{ code: 'waiting_for', ref: { kind: 'products', source_key: 'P9' } }],
		waiting_for: { kind: 'products', source_key: 'P9' },
		waiting_children: [],
		...over
	});

const page_ = (...items: unknown[]) => ({ items, has_more: false });
const list = (status: string, ...items: unknown[]): MockFixture => ({
	method: 'GET',
	path: INBOX,
	query: { status },
	status: 200,
	body: page_(...items)
});
const row = (r: { id: string }): MockFixture => ({
	method: 'GET',
	path: `${INBOX}/${r.id}`,
	status: 200,
	body: r
});

/** Go's PATCH of a row: the row as it reads after the edit (a version on). */
const edited = <R extends { id: string }>(r: R): MockFixture => ({
	method: 'PATCH',
	path: `${INBOX}/${r.id}`,
	status: 200,
	body: r
});
/** A module's answer to a retry: the row's outcome. */
const retried = <R extends { id: string }>(r: R, state: string): MockFixture => ({
	method: 'POST',
	path: r.id === BATCH_ID ? BATCH_RETRY : PRODUCT_RETRY,
	status: 200,
	body: {
		import_id: '00000000-0000-4000-8000-0000000f00ff',
		row_id: r.id,
		result: { index: 0, source_key: 'P9', state }
	}
});
const sent = async (method: string, path: string) =>
	(await listMockCalls()).filter((c) => c.method === method && c.path === path);

async function open(page: Page, path: string, permissions = PERMISSIONS) {
	await signInAsTier(page, { tier: 'tenant-user', permissions });
	await page.goto(path);
	await page.waitForSelector('html[data-hydrated="true"]');
}

const inboxList = (page: Page) => page.getByTestId('import-inbox-list');
const detail = (page: Page) => page.getByTestId('import-row-detail');

test.describe('Stock: the Import inbox', () => {
	test.beforeEach(async () => {
		await resetMock();
		await registerMocks([
			list('open', product(), batch()),
			list('resolved'),
			list('dismissed'),
			row(product()),
			row(batch())
		]);
	});

	test("the page's title is the section's name: the trail's last crumb and the h1 agree", async ({
		page
	}) => {
		await open(page, '/inventory/import-inbox');
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Import inbox');
		await expect(
			page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('listitem').last()
		).toHaveText('Import inbox');
	});

	test('lists a product to fix and a batch waiting for it', async ({ page }) => {
		await open(page, '/inventory/import-inbox');
		const rows = inboxList(page);
		await expect(rows.getByRole('link', { name: /Paracetamol 500/ })).toContainText('To fix');
		await expect(rows.getByRole('link', { name: /BN-001/ })).toContainText('Waiting');

		const calls = await listMockCalls();
		const read = calls.find((c) => c.method === 'GET' && c.path === INBOX);
		expect(read?.query).toContain('kind=products');
		expect(read?.query).toContain('kind=batches');
		expect(read?.query).toContain('status=open');
	});

	test('save and retry lands the row and it leaves the open list', async ({ page }) => {
		await open(page, `/inventory/import-inbox/${PRODUCT_ID}`);
		await expect(detail(page).getByText('SKU is already used by another record.')).toBeVisible();

		const payload = { source_key: 'P9', name: 'Paracetamol 500', sku: 'PCM-500-B' };
		const landedProduct = product({
			status: 'resolved',
			version: 4,
			payload,
			waiting_children: [{ ...BATCH_REF, status: 'resolved' }]
		});
		const landedBatch = batch({ status: 'resolved' });
		await registerMocks([edited(product({ version: 3, payload })), retried(product(), 'created')]);

		await detail(page).getByRole('button', { name: 'Edit' }).click();
		const sheet = page.getByRole('dialog');
		await sheet.getByLabel('SKU').fill('PCM-500-B');
		await sheet.getByRole('button', { name: 'Save and retry' }).click();
		await expect(sheet).toBeHidden();
		await expect(detail(page).getByTestId('import-row-outcome')).toContainText('Imported');

		// Go flips the status a moment after the answer: until the retry has been made the row reads as it was, so the
		// web's poll is what finds it resolved (the lists and rows are scripted only now)
		await registerMocks([
			list('resolved', landedProduct, landedBatch),
			row(landedProduct),
			row(landedBatch),
			list('open')
		]);

		// the edit first, at the version read; then the retry, in the product's module, at the version the edit made
		const [patch] = await sent('PATCH', `${INBOX}/${PRODUCT_ID}`);
		const edit = JSON.parse(patch?.body ?? '{}');
		expect(edit.version).toBe(2);
		expect(edit.payload.sku).toBe('PCM-500-B');
		expect(edit.payload.source_key).toBe('P9');
		const [retry] = await sent('POST', PRODUCT_RETRY);
		expect(JSON.parse(retry?.body ?? '{}')).toEqual({ row_id: PRODUCT_ID, version: 3 });
		expect(retry?.['x-command-id']).toMatch(/^[0-9a-f-]{36}$/);
		expect(await sent('POST', `${INBOX}/${PRODUCT_ID}/retry`)).toEqual([]);

		// the status flips: the row leaves the open list
		await expect(inboxList(page).getByRole('link', { name: /Paracetamol 500/ })).toHaveCount(0, {
			timeout: 15_000
		});

		await detail(page).getByRole('link', { name: 'Batch B1 · Resolved' }).click();
		await expect(page).toHaveURL(new RegExp(`/inventory/import-inbox/${BATCH_ID}$`));
		await expect(detail(page).getByText('Resolved', { exact: true })).toBeVisible();

		await inboxList(page).getByRole('radio', { name: 'Resolved' }).click();
		await expect(inboxList(page).getByText('BN-001')).toBeVisible();
	});

	test('a printed month is sent as Go reads it; a day Go cannot read, left alone, goes back as the workbook had it', async ({
		page
	}) => {
		const held = batch({
			payload: {
				source_key: 'B1',
				product_key: 'P9',
				batch_number: 'BN-001',
				expiry: '09/2027',
				manufacture_date: '31/03/2027'
			}
		});
		await registerMocks([row(held), edited({ ...held, version: 3 }), retried(held, 'created')]);
		await open(page, `/inventory/import-inbox/${BATCH_ID}`);

		await detail(page).getByRole('button', { name: 'Edit' }).click();
		const sheet = page.getByRole('dialog');
		await expect(sheet.getByLabel('Expiry (YYYY-MM)')).toHaveValue('2027-09');
		await expect(sheet.getByText('The workbook had: 31/03/2027')).toBeVisible();
		await sheet.getByRole('button', { name: 'Save and retry' }).click();
		await expect(sheet).toBeHidden();

		const [patch] = await sent('PATCH', `${INBOX}/${BATCH_ID}`);
		const body = JSON.parse(patch?.body ?? '{}');
		expect(body.payload.expiry).toBe('2027-09');
		// untouched, the unread cell is judged again by Go, never cleared
		expect(body.payload.manufacture_date).toBe('31/03/2027');
	});

	test('a row held without a key takes one, and lands', async ({ page }) => {
		const keyless = product({
			source_key: '',
			payload: { source_key: '', name: 'Paracetamol 500', sku: 'PCM-500' },
			reasons: [{ code: 'required', field: 'source_key' }],
			waiting_children: []
		});
		const landed = product({
			source_key: 'P77',
			status: 'resolved',
			payload: { source_key: 'P77', name: 'Paracetamol 500', sku: 'PCM-500' },
			waiting_children: []
		});
		await registerMocks([
			row(keyless),
			edited({ ...landed, status: 'open' }),
			retried(landed, 'created')
		]);
		await open(page, `/inventory/import-inbox/${PRODUCT_ID}`);

		await detail(page).getByRole('button', { name: 'Edit' }).click();
		const sheet = page.getByRole('dialog');
		await sheet.getByRole('button', { name: 'Save and retry' }).click();
		await expect(sheet.getByLabel('Source key')).toHaveAttribute('aria-invalid', 'true');
		await sheet.getByLabel('Source key').fill('P77');
		await sheet.getByRole('button', { name: 'Save and retry' }).click();
		await expect(sheet).toBeHidden();

		const [patch] = await sent('PATCH', `${INBOX}/${PRODUCT_ID}`);
		const body = JSON.parse(patch?.body ?? '{}');
		expect(body.payload.source_key).toBe('P77');
		expect(body.payload.name).toBe('Paracetamol 500');
	});

	test('the twin row link in the edit sheet opens that row and closes the sheet', async ({
		page
	}) => {
		const twin = product({
			id: TWIN_ID,
			source_key: 'P10',
			payload: { source_key: 'P10', name: 'Paracetamol 501', sku: 'PCM-501' },
			waiting_children: []
		});
		await registerMocks([
			row(twin),
			{
				method: 'PATCH',
				path: `${INBOX}/${PRODUCT_ID}`,
				status: 409,
				body: { error: 'inbox_row_duplicate', twin_row_id: TWIN_ID }
			}
		]);
		await open(page, `/inventory/import-inbox/${PRODUCT_ID}`);

		await detail(page).getByRole('button', { name: 'Edit' }).click();
		const sheet = page.getByRole('dialog');
		await sheet.getByLabel('SKU').fill('PCM-501');
		await sheet.getByRole('button', { name: 'Save and retry' }).click();
		await sheet.getByTestId('import-row-twin').getByRole('link', { name: 'Open that row' }).click();

		await expect(page).toHaveURL(new RegExp(`/inventory/import-inbox/${TWIN_ID}$`));
		await expect(page.getByRole('dialog')).toBeHidden();
		await expect(detail(page)).toContainText('Paracetamol 501');
	});

	test('Dismiss asks for a reason; the row stays under Dismissed with it', async ({ page }) => {
		await open(page, `/inventory/import-inbox/${PRODUCT_ID}`);
		await expect(detail(page)).toBeVisible();

		const dismissed = product({ status: 'dismissed', dismiss_reason: 'Not ours', version: 3 });
		await registerMocks([
			{
				method: 'POST',
				path: `${INBOX}/${PRODUCT_ID}/dismiss`,
				status: 200,
				body: dismissed
			},
			list('open', batch()),
			list('dismissed', dismissed),
			row(dismissed)
		]);

		await detail(page).getByRole('button', { name: 'Dismiss' }).click();
		const dialog = page.getByRole('alertdialog');
		await dialog.getByLabel('Why is it dismissed?').fill('Not ours');
		await dialog.getByRole('button', { name: 'Dismiss' }).click();
		await expect(dialog).toBeHidden();

		const calls = await listMockCalls();
		const sent = calls.find((c) => c.method === 'POST' && c.path.endsWith('/dismiss'));
		expect(JSON.parse(sent?.body ?? '{}')).toEqual({ version: 2, reason: 'Not ours' });

		await inboxList(page).getByRole('radio', { name: 'Dismissed' }).click();
		await expect(inboxList(page).getByText('Dismissed: Not ours')).toBeVisible();
		await expect(detail(page).getByText('Not ours')).toBeVisible();
	});

	test('without inventory.catalog.import Stock shows no Import inbox view', async ({ page }) => {
		await registerMocks([
			{
				method: 'GET',
				path: '/api/v1/inventory/products',
				status: 200,
				body: { ...page_(), sort: 'created:desc' }
			}
		]);
		await open(page, '/inventory', ['inventory.catalog.read']);
		const views = page.getByRole('navigation', { name: 'Stock views' });
		await expect(views.getByRole('link', { name: 'Medicines' })).toBeVisible();
		await expect(views.getByRole('link', { name: 'Import inbox' })).toHaveCount(0);

		await page.goto('/inventory/import-inbox');
		await expect(inboxList(page)).toHaveCount(0);
		const reads = (await listMockCalls()).filter((c) => c.path.startsWith(INBOX));
		expect(reads).toEqual([]);
	});
});
