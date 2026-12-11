import type { BrowserContext, Page } from '@playwright/test';
import {
	BulkImportBatchRow,
	BulkImportProductRow,
	BulkImportSupplierRow,
	InboxRow,
	ListInboxResponse,
	RetryInboxRowAnswer
} from '../../src/lib/api/generated/openapi-zod.ts';
import { fake } from '../support/fake/playwright.ts';
import { answered, asRecord, retryOptions, type Api } from './api.ts';
import {
	cleanup,
	expect,
	expectClean,
	liveName,
	signedInAsOwnPerson,
	test,
	watchPage
} from './helpers.ts';
import { asOwnPersonInCompany, hydrated, switchOffIfActive } from './flows.ts';
import {
	addCompanyAdmin,
	apiOf,
	callerOf,
	companyAdmin,
	landSheet,
	sent,
	signInAsMember,
	type Caller
} from './import-flows.ts';

/**
 * The Import inbox on the real Go (ADR 0081; leadkart-go `fix/wbi-final-review`, internal/imports): the rows a real
 * bulk import held, listed and read one by one, retried (at the version read; a keyless row given a key; an edit that
 * repeats another open row is refused with that row's id) and dismissed with a reason, through the API and the
 * Purchase app's Import inbox. The importer is the company's Administrator, a member the run makes. The rows the run
 * leaves open are dismissed at the end (a row is never deleted). Serial: each test takes up the rows the last left.
 */
signedInAsOwnPerson(import.meta.filename);
test.describe.configure({ mode: 'serial' });

const admin = companyAdmin('inbox-admin', 'Inbox');

let own: BrowserContext | undefined;
let caller: Caller | undefined;

async function adminPage(): Promise<Page> {
	const page = await own!.newPage();
	caller = caller ? { ...caller, page } : await callerOf(page);
	return page;
}

type Row = ReturnType<typeof InboxRow.parse>;

const inboxRow = async (api: Api, id: string): Promise<Row> =>
	InboxRow.parse(
		(await answered(api, 'GET', `/api/v1/imports/inbox/${id}`, undefined, retryOptions())).body
	);

const retry = (api: Api, row: Row, payload?: Record<string, unknown>, version = row.version) =>
	sent(api, 'POST', `/api/v1/imports/inbox/${row.id}/retry`, {
		version,
		...(payload === undefined ? {} : { payload })
	});

const dismiss = (api: Api, row: Row, reason: string) =>
	sent(api, 'POST', `/api/v1/imports/inbox/${row.id}/dismiss`, { version: row.version, reason });

/** The rows one import held, by the name each row carries (a keyless row has no key to find it by). */
async function heldRows(api: Api, importId: string): Promise<Map<string, Row>> {
	const listed = await answered(
		api,
		'GET',
		`/api/v1/imports/inbox?import_id=${importId}&status=open`,
		undefined,
		retryOptions()
	);
	const items = ListInboxResponse.parse(listed.body).items;
	const rows = new Map<string, Row>();
	for (const item of items)
		rows.set(String(item.payload.name ?? item.source_key), await inboxRow(api, item.id));
	return rows;
}

const keyA = liveName('inbox-a');
const names = {
	a: liveName('inbox-a'),
	twin: liveName('inbox-a-again'),
	keyless: liveName('inbox-keyless'),
	d: liveName('inbox-d'),
	product: liveName('inbox-product')
};
/** The suppliers import's id and the products and batches one's (each held rows). */
const imports: string[] = [];

test.beforeAll(async ({ browser, baseURL }) => {
	await asOwnPersonInCompany(browser, baseURL!, (page) => addCompanyAdmin(page, admin));
	own = await signInAsMember(browser, baseURL!, admin);
});

test('a bulk import holds the rows to fix; the inbox lists them and reads each', async () => {
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	// no state is the one field a supplier may not lack (import_suppliers.go:379-380); the second row repeats the
	// first's key (triage.go:42-73, rule 2: duplicate_in_workbook); the third has no key (rule 1)
	const suppliers = await landSheet(caller!, 'suppliers', {
		file: `${liveName('inbox-suppliers')}.xlsx`,
		rows: [
			fake(BulkImportSupplierRow, { source_key: keyA, name: names.a }),
			fake(BulkImportSupplierRow, { source_key: keyA, name: names.twin }),
			fake(BulkImportSupplierRow, { source_key: '', name: names.keyless }),
			fake(BulkImportSupplierRow, { source_key: liveName('inbox-d'), name: names.d })
		]
	});
	expect(suppliers.results.map((r) => r.state)).toEqual(['to_fix', 'to_fix', 'to_fix', 'to_fix']);
	expect(suppliers.results[1]!.reasons).toContainEqual(
		expect.objectContaining({ code: 'duplicate_in_workbook' })
	);
	// a product with no name is to fix; its batch waits for it (triage.go:94-105)
	const productKey = liveName('inbox-product');
	const products = await landSheet(caller!, 'products', {
		file: `${liveName('inbox-products')}.xlsx`,
		rows: [fake(BulkImportProductRow, { source_key: productKey, name: '' })]
	});
	const batches = await landSheet(caller!, 'batches', {
		file: `${liveName('inbox-batches')}.xlsx`,
		rows: [
			fake(BulkImportBatchRow, {
				source_key: liveName('inbox-batch'),
				product_key: productKey,
				batch_number: 'LIVE3',
				expiry: '2029-12',
				mrp: '50',
				purchase_price: '30'
			})
		]
	});
	expect(batches.results[0]).toMatchObject({ state: 'to_fix', reasons: [{ code: 'waiting_for' }] });
	imports.push(suppliers.import_id, products.import_id, batches.import_id);

	// inbox_http.go:54-104 (list by import), :141-160 (one row)
	const held = await heldRows(api, suppliers.import_id);
	expect([...held.keys()].sort()).toEqual([names.a, names.twin, names.keyless, names.d].sort());
	expect(held.get(names.keyless)).toMatchObject({
		kind: 'suppliers',
		source_key: '',
		status: 'open'
	});
	expect(held.get(names.a)!.reasons).toContainEqual(
		expect.objectContaining({ code: 'required', field: 'state' })
	);
	const batch = [...(await heldRows(api, batches.import_id)).values()][0]!;
	expect(batch.waiting_for).toMatchObject({ kind: 'products', source_key: productKey });
	expectClean(d);
});

test('retry: the version read, an edit that repeats an open row, a key that may not change, and a fixed row lands', async () => {
	await adminPage();
	const api = apiOf(caller!);
	const held = await heldRows(api, imports[0]!);
	const a = held.get(names.a)!;
	const twin = held.get(names.twin)!;

	// the edit makes the row the same as another open one (same kind, key, payload): that one is named (inbox_http.go:279-283)
	const same = await retry(api, twin, a.payload);
	expect(same.status).toBe(409);
	expect(asRecord(same.body)).toMatchObject({ error: 'inbox_row_duplicate', twin_row_id: a.id });

	// a write names the version it read (retry_row.go:155-166)
	const stale = await retry(api, twin, undefined, twin.version + 1);
	expect(stale.status).toBe(409);
	expect(asRecord(stale.body).error).toBe('version_conflict');

	// fixed (a Packing supplier needs no licence, only its state): it lands and the row is resolved
	const fixed = RetryInboxRowAnswer.parse(
		(
			await answered(
				api,
				'POST',
				`/api/v1/imports/inbox/${a.id}/retry`,
				{ version: a.version, payload: { ...a.payload, kind: 'Packing', state: 'Punjab' } },
				retryOptions()
			)
		).body
	);
	expect(fixed).toMatchObject({
		status: 'resolved',
		resolved_state: 'created',
		record_id: expect.any(String)
	});

	// a row held without a key is given one (retry_row.go:172-208: an empty key is still required)
	const keyless = held.get(names.keyless)!;
	const keyed = await answered(
		api,
		'POST',
		`/api/v1/imports/inbox/${keyless.id}/retry`,
		{
			version: keyless.version,
			payload: {
				...keyless.payload,
				source_key: liveName('inbox-keyed'),
				kind: 'Packing',
				state: 'Punjab'
			}
		},
		retryOptions()
	);
	expect(RetryInboxRowAnswer.parse(keyed.body)).toMatchObject({
		status: 'resolved',
		source_key: liveName('inbox-keyed')
	});

	// a keyed row's key is not editable (retry_row.go:198-199, inbox_http.go:287-288)
	const d = held.get(names.d)!;
	const rekeyed = await retry(api, d, { ...d.payload, source_key: liveName('inbox-d-other') });
	expect(rekeyed.status).toBe(422);
	expect(asRecord(rekeyed.body)).toMatchObject({
		error: 'inbox_payload_invalid',
		errors: { source_key: ['not_editable'] }
	});
});

test('a retried parent lands the rows waiting for it', async () => {
	await adminPage();
	const api = apiOf(caller!);
	const product = [...(await heldRows(api, imports[1]!)).values()][0]!;
	const batch = [...(await heldRows(api, imports[2]!)).values()][0]!;
	const landed = await answered(
		api,
		'POST',
		`/api/v1/imports/inbox/${product.id}/retry`,
		{ version: product.version, payload: { ...product.payload, name: names.product } },
		retryOptions()
	);
	// retry_row.go RetryRowHandler: once the row is resolved, the rows waiting for it land in the same transaction
	expect(RetryInboxRowAnswer.parse(landed.body)).toMatchObject({ status: 'resolved' });
	expect(asRecord(landed.body).children_left_open).toBeUndefined();
	expect(await inboxRow(api, batch.id)).toMatchObject({
		status: 'resolved',
		record_id: expect.any(String)
	});
});

test('dismiss: a reason is required, and a dismissed row is closed', async () => {
	await adminPage();
	const api = apiOf(caller!);
	const d = (await heldRows(api, imports[0]!)).get(names.d)!;
	// row.go:297-300: a blank reason is required (inbox_http.go:289-290)
	const blank = await dismiss(api, d, '   ');
	expect(blank.status).toBe(422);
	expect(asRecord(blank.body)).toMatchObject({
		error: 'inbox_dismiss_invalid',
		errors: { reason: ['required'] }
	});

	const reason = 'live suite: not a supplier we keep';
	const dismissed = InboxRow.parse(
		(
			await answered(
				api,
				'POST',
				`/api/v1/imports/inbox/${d.id}/dismiss`,
				{ version: d.version, reason },
				retryOptions()
			)
		).body
	);
	expect(dismissed).toMatchObject({ status: 'dismissed', dismiss_reason: reason });

	// inbox_http.go:275-276
	const twice = await dismiss(api, dismissed, reason);
	expect(twice.status).toBe(409);
	expect(asRecord(twice.body).error).toBe('inbox_row_closed');
});

test('the Purchase Import inbox opens a held row and dismisses it with a reason', async () => {
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	const twin = (await heldRows(api, imports[0]!)).get(names.twin)!;

	await page.goto(`/purchase/import-inbox/${twin.id}`);
	await hydrated(page);
	await expect(page.getByTestId('import-inbox-list')).toBeVisible();
	const detail = page.getByTestId('import-row-detail');
	await expect(detail.getByTestId('import-row-title')).toHaveText(names.twin);
	await detail.getByRole('button', { name: 'Dismiss', exact: true }).click();
	const dialog = page.getByRole('alertdialog', { name: 'Dismiss this row' });
	const reason = 'live suite: the same supplier twice';
	await dialog.getByRole('textbox', { name: /^Why is it dismissed/ }).fill(reason);
	await dialog.getByRole('button', { name: 'Dismiss', exact: true }).click();
	await expect(dialog).toBeHidden();
	await expect(detail).toContainText(reason);
	expect(await inboxRow(api, twin.id)).toMatchObject({
		status: 'dismissed',
		dismiss_reason: reason
	});
	expectClean(d);
});

test.afterAll(async ({ browser, baseURL }) => {
	// whatever a failed test left open is dismissed: an open row would count in every later "Complete your data"
	if (own && caller) {
		await cleanup('the open rows of the inbox imports', async () => {
			await adminPage();
			const api = apiOf(caller!);
			for (const importId of imports) {
				for (const row of (await heldRows(api, importId)).values()) {
					await dismiss(api, row, 'live suite cleanup');
				}
			}
		});
	}
	await own?.close().catch(() => undefined);
	await asOwnPersonInCompany(browser, baseURL!, (page) =>
		cleanup(`member ${admin.email}`, () => switchOffIfActive(page, admin.email))
	);
});
