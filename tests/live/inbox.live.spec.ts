import { randomUUID } from 'node:crypto';
import type { BrowserContext, Page } from '@playwright/test';
import {
	BulkImportBatchRow,
	BulkImportProductRow,
	BulkImportSupplierRow,
	BulkRetryAnswer,
	InboxRow,
	ListInboxResponse
} from '../../src/lib/api/generated/openapi-zod.ts';
import type { WorkbookKindKey } from '../../src/lib/features/imports/workbook/workbook-sheets.ts';
import { fake } from '../support/fake/playwright.ts';
import { answered, asRecord, retryOptions, type Api, type ApiAnswer } from './api.ts';
import {
	cleanup,
	expect,
	expectClean,
	liveName,
	signedInAsOwnPerson,
	test,
	watchPage
} from './live-spec-actions.ts';
import { asOwnPersonInCompany, hydrated, switchOffIfActive } from './flows.ts';
import {
	addCompanyAdmin,
	apiOf,
	bulkPath,
	callerOf,
	companyAdmin,
	landSheet,
	sent,
	signInAsMember,
	type Caller
} from './import-flows.ts';

/**
 * The Import inbox on the real Go (ADR 0081, conformance design 4.2.3; leadkart-go conf/main 05970927, internal/imports):
 * the rows a real bulk import held, listed and read one by one; EDITED in the inbox (`PATCH /imports/inbox/{rowId}`:
 * the row stays open, nothing lands, http.go:64, inbox_http.go:189-207) and RETRIED in the module that owns the kind
 * (`POST <kind's bulk path>/retry` with `{row_id, version}` and an X-Command-Id; the inbox has no retry route of its
 * own, http.go:61-64, bulkimporthttp/retry.go:65-98); the rows waiting for a landed parent released and retried by
 * their owners; a row dismissed with a reason, through the API and the Purchase app's Import inbox. The importer is the
 * company's Administrator, a member the run makes. The rows the run leaves open are dismissed at the end (a row is
 * never deleted). Serial: each test takes up the rows the last left.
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

/** PATCH /v1/imports/inbox/{rowId}: `{version, payload}` (InboxRowEditRequest); 200 is the row as its GET (inbox_http.go:189-207). */
const edit = (api: Api, row: Row, payload: Record<string, unknown>, version = row.version) =>
	sent(api, 'PATCH', `/api/v1/imports/inbox/${row.id}`, { version, payload });

/**
 * The retry in the module that owns `kind`: `POST <bulk path>/retry` with `{row_id, version}` (BulkRetryRequest,
 * retry.go:39-42) and a command id of its own unless one is given (a commit without one is refused, retry.go:79-82).
 */
const retry = (
	kind: WorkbookKindKey,
	row: Pick<Row, 'id' | 'version'>,
	commandId: string | null = randomUUID()
) =>
	sent(
		apiOf(caller!, commandId === null ? {} : { 'x-command-id': commandId }),
		'POST',
		`${bulkPath(kind)}/retry`,
		{ row_id: row.id, version: row.version }
	);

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

/**
 * The inbox row once it reads `status`: a retry answers the row's outcome at once, but the row itself changes when the
 * import log consumes the chunk's event, typically within 2 s (api/openapi.yaml, POST /orders/customer-accounts/bulk/retry: "typically within 2 s"); a released row is
 * retried by its own module after that.
 */
async function rowWhen(
	api: Api,
	id: string,
	status: Row['status'],
	timeout = 30_000
): Promise<Row> {
	let row: Row | undefined;
	await expect
		.poll(
			async () => {
				row = await inboxRow(api, id);
				return row.status;
			},
			{ message: `inbox row ${id} reads ${status}`, timeout }
		)
		.toBe(status);
	return row!;
}

/** What a retry answers (BulkRetryAnswer, retry.go:45-49: `{import_id, row_id, result}`), 200 or the test fails here. */
function landed(answer: ApiAnswer): ReturnType<typeof BulkRetryAnswer.parse> {
	expect(answer.status).toBe(200);
	return BulkRetryAnswer.parse(answer.body);
}

const keyA = liveName('inbox-a');
const names = {
	a: liveName('inbox-a'),
	twin: liveName('inbox-a-again'),
	keyless: liveName('inbox-keyless'),
	d: liveName('inbox-d'),
	product: liveName('inbox-product')
};
/** A supplier row's cells that hold it: a State naming no state, and no GSTIN to settle one (a wrong value). */
const heldState = { state: 'Atlantis', gstin: '' };
/** The suppliers import's id and the products and batches one's (each held rows). */
const imports: string[] = [];

test.beforeAll(async ({ browser, baseURL }) => {
	await asOwnPersonInCompany(browser, baseURL!, (page) => addCompanyAdmin(page, admin));
	own = await signInAsMember(browser, baseURL!, admin);
});

test('a bulk import holds the rows to fix; the inbox lists them and reads each', async () => {
	test.setTimeout(120_000);
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	// a State cell that names no state, with no GSTIN to settle one, is a wrong value: held (an empty cell is a gap the
	// supplier lands with, owner 2026-12-14; leadkart-go import_suppliers.go, the CodeInvalid state reason); the second
	// row repeats the first's key (triage.go, rule 2: duplicate_in_workbook); the third has no key (rule 1)
	const suppliers = await landSheet(caller!, 'suppliers', {
		file: `${liveName('inbox-suppliers')}.xlsx`,
		rows: [
			fake(BulkImportSupplierRow, { source_key: keyA, name: names.a, ...heldState }),
			fake(BulkImportSupplierRow, { source_key: keyA, name: names.twin }),
			fake(BulkImportSupplierRow, { source_key: '', name: names.keyless }),
			fake(BulkImportSupplierRow, { source_key: liveName('inbox-d'), name: names.d, ...heldState })
		]
	});
	expect(suppliers.results.map((r) => r.state)).toEqual(['to_fix', 'to_fix', 'to_fix', 'to_fix']);
	expect(suppliers.results[1]!.reasons).toContainEqual(
		expect.objectContaining({ code: 'duplicate_in_workbook' })
	);
	// a product with no name is to fix; its batch waits for it (triage.go:56-60, batches' link to its product)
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

	// the rows reach the inbox when the import log consumes the chunk's event (inbox_http.go:57-107 list by import,
	// :142-163 one row)
	await expect
		.poll(async () => (await heldRows(api, suppliers.import_id)).size, { timeout: 20_000 })
		.toBe(4);
	const held = await heldRows(api, suppliers.import_id);
	expect([...held.keys()].sort()).toEqual([names.a, names.twin, names.keyless, names.d].sort());
	expect(held.get(names.keyless)).toMatchObject({
		kind: 'suppliers',
		source_key: '',
		status: 'open'
	});
	expect(held.get(names.a)!.reasons).toContainEqual(
		expect.objectContaining({ code: 'invalid', field: 'state' })
	);
	await expect
		.poll(async () => (await heldRows(api, batches.import_id)).size, { timeout: 20_000 })
		.toBe(1);
	const batch = [...(await heldRows(api, batches.import_id)).values()][0]!;
	expect(batch.waiting_for).toMatchObject({ kind: 'products', source_key: productKey });
	expectClean(d);
});

test('live: a held row reaches the inbox and a retry lands it', async () => {
	test.setTimeout(120_000);
	await adminPage();
	const api = apiOf(caller!);
	const a = (await heldRows(api, imports[0]!)).get(names.a)!;
	const fixed = { ...a.payload, kind: 'Packing', state: 'Punjab' };

	// an edit lands nothing: the row stays open, a version on, with the payload as edited (edit_row.go:13-16,
	// the answer is the row as its GET: inbox_http.go:189-207)
	const edited = InboxRow.parse((await edit(api, a, fixed).then(okBody)).body);
	expect(edited).toMatchObject({ status: 'open', payload: fixed });
	expect(edited.version).toBeGreaterThan(a.version);
	expect(edited.record_id).toBeUndefined();

	// the retry is the owning module's route (purchase/ports/import_http.go:47), at the version the edit made
	const command = randomUUID();
	const answer = await retry('suppliers', edited, command);
	const result = landed(answer);
	expect(result).toMatchObject({
		import_id: a.import_id,
		row_id: a.id,
		result: { state: 'created', source_key: keyA, id: expect.any(String) }
	});

	// the same command again: the idempotency middleware answers the stored 200 (retry.go:59-60)
	const replay = await retry('suppliers', edited, command);
	expect(replay.status).toBe(200);
	expect(BulkRetryAnswer.parse(replay.body)).toEqual(result);

	// the inbox row changes a moment later: resolved as the record the retry landed
	const resolved = await rowWhen(api, a.id, 'resolved');
	expect(resolved).toMatchObject({ resolved_state: 'created', record_id: result.result.id });

	// a closed row is not retried again (retry.go:137-138: 409 inbox_row_closed)
	const again = await retry('suppliers', resolved);
	expect(again.status).toBe(409);
	expect(asRecord(again.body).error).toBe('inbox_row_closed');
});

test('a row held without a key is given one by its edit, and lands under it', async () => {
	test.setTimeout(120_000);
	await adminPage();
	const api = apiOf(caller!);
	const keyless = (await heldRows(api, imports[0]!)).get(names.keyless)!;
	const key = liveName('inbox-keyed');
	// an empty key is the one thing an edit may set (row_rules.go:30-63, domain/inbox/row.go:243-256)
	const edited = InboxRow.parse(
		(
			await edit(api, keyless, {
				...keyless.payload,
				source_key: key,
				kind: 'Packing',
				state: 'Punjab'
			}).then(okBody)
		).body
	);
	expect(edited).toMatchObject({ status: 'open', source_key: key });
	const result = landed(await retry('suppliers', edited));
	expect(result.result).toMatchObject({ state: 'created', source_key: key });
	expect(await rowWhen(api, keyless.id, 'resolved')).toMatchObject({
		record_id: result.result.id
	});
});

test('edit and retry refuse what Go refuses: a repeat of an open row, a stale version, a changed key, another kind, no command id', async () => {
	await adminPage();
	const api = apiOf(caller!);
	const held = await heldRows(api, imports[0]!);
	const twin = held.get(names.twin)!;
	const d = held.get(names.d)!;

	// an edit names the version it read (inbox_http.go:322-329 versionGiven; inbox.ErrVersionConflict is 409, :278-279)
	const stale = await edit(api, twin, twin.payload, twin.version + 1);
	expect(stale.status).toBe(409);
	expect(asRecord(stale.body).error).toBe('version_conflict');

	// a retry names the version it read too (retry.go:139-140: 409 version_conflict)
	const moved = await retry('suppliers', { id: twin.id, version: twin.version + 1 });
	expect(moved.status).toBe(409);
	expect(asRecord(moved.body).error).toBe('version_conflict');

	// a keyed row's key is not editable (row_rules.go:61, inbox_http.go:288-289: 422 inbox_payload_invalid)
	const rekeyed = await edit(api, d, { ...d.payload, source_key: liveName('inbox-d-other') });
	expect(rekeyed.status).toBe(422);
	expect(asRecord(rekeyed.body)).toMatchObject({
		error: 'inbox_payload_invalid',
		errors: { source_key: ['not_editable'] }
	});

	// another kind's retry never reveals this row (bulkimport/held.go:20-22, retry.go:135-136: 404 inbox_row_not_found)
	const wrongKind = await retry('products', d);
	expect(wrongKind.status).toBe(404);
	expect(asRecord(wrongKind.body).error).toBe('inbox_row_not_found');

	// a retry without a command id is refused before anything lands (retry.go:79-82: 400 command_id_required)
	const bare = await retry('suppliers', d, null);
	expect(bare.status).toBe(400);
	expect(asRecord(bare.body)).toMatchObject({
		error: 'command_id_required',
		errors: { 'X-Command-Id': ['required'] }
	});

	// a body that is not exactly {row_id, version} is 400 import_request_invalid (retry.go:103-125)
	const noVersion = await sent(
		apiOf(caller!, { 'x-command-id': randomUUID() }),
		'POST',
		`${bulkPath('suppliers')}/retry`,
		{ row_id: d.id }
	);
	expect(noVersion.status).toBe(400);
	expect(asRecord(noVersion.body)).toMatchObject({
		error: 'import_request_invalid',
		errors: { version: ['required'] }
	});
	// nothing above changed the row
	expect(await inboxRow(api, d.id)).toMatchObject({ status: 'open', version: d.version });
});

test('an edit that repeats another open row names that row', async () => {
	test.setTimeout(120_000);
	await adminPage();
	const api = apiOf(caller!);
	// two open rows of one kind and key: a supplier key held twice by two imports (each import's repeat is its own
	// duplicate_in_workbook, so the key is held once per import; the second import's row is the twin)
	const key = liveName('inbox-twin-key');
	const first = await landSheet(caller!, 'suppliers', {
		file: `${liveName('inbox-twin-1')}.xlsx`,
		rows: [
			fake(BulkImportSupplierRow, { source_key: key, name: liveName('inbox-twin-a'), ...heldState })
		]
	});
	const second = await landSheet(caller!, 'suppliers', {
		file: `${liveName('inbox-twin-2')}.xlsx`,
		rows: [
			fake(BulkImportSupplierRow, { source_key: key, name: liveName('inbox-twin-b'), ...heldState })
		]
	});
	imports.push(first.import_id, second.import_id);
	// the second import's row is held too, unless the key is "already there": a held row claims nothing (triage.go:61-72)
	expect(second.results[0]!.state).toBe('to_fix');
	await expect
		.poll(async () => (await heldRows(api, first.import_id)).size, { timeout: 20_000 })
		.toBe(1);
	await expect
		.poll(async () => (await heldRows(api, second.import_id)).size, { timeout: 20_000 })
		.toBe(1);
	const one = [...(await heldRows(api, first.import_id)).values()][0]!;
	const other = [...(await heldRows(api, second.import_id)).values()][0]!;

	const same = await edit(api, other, one.payload);
	expect(same.status).toBe(409);
	expect(asRecord(same.body)).toMatchObject({ error: 'inbox_row_duplicate', twin_row_id: one.id });
});

test('a retried parent releases the rows waiting for it, and their owner lands them', async () => {
	test.setTimeout(180_000);
	await adminPage();
	const api = apiOf(caller!);
	const product = [...(await heldRows(api, imports[1]!)).values()][0]!;
	const batch = [...(await heldRows(api, imports[2]!)).values()][0]!;

	const edited = InboxRow.parse(
		(await edit(api, product, { ...product.payload, name: names.product }).then(okBody)).body
	);
	const result = landed(await retry('products', edited));
	// a product with no HSN lands incomplete, as a product of an import does (product_import.go gaps)
	expect(result.result.state).toBe('incomplete');
	await rowWhen(api, product.id, 'resolved', 30_000);

	// the batch waited for that product key: the retry's commit releases it (imports/integrationevents/released.go:12-33)
	// and Inventory retries it as a chunk of its own (inventory/ports/subscribers/held_rows_released.go)
	const landedBatch = await rowWhen(api, batch.id, 'resolved', 90_000);
	expect(landedBatch.record_id).toEqual(expect.any(String));
});

test('dismiss: a reason is required, and a dismissed row is closed', async () => {
	await adminPage();
	const api = apiOf(caller!);
	const d = (await heldRows(api, imports[0]!)).get(names.d)!;
	// row.go:297-300 (humantext required) → inbox_http.go:290-291: 422 inbox_dismiss_invalid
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

	// inbox_http.go:276-277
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
					await answered(
						api,
						'POST',
						`/api/v1/imports/inbox/${row.id}/dismiss`,
						{ version: row.version, reason: 'live suite cleanup' },
						retryOptions()
					);
				}
			}
		});
	}
	await own?.close().catch(() => undefined);
	await asOwnPersonInCompany(browser, baseURL!, (page) =>
		cleanup(`member ${admin.email}`, () => switchOffIfActive(page, admin.email))
	);
});

/** A write's answer that must be a 200: the status is named when it is not. */
function okBody<T extends { status: number; body: unknown }>(answer: T): T {
	expect(answer.status, JSON.stringify(asRecord(answer.body).error)).toBe(200);
	return answer;
}
