import { randomUUID } from 'node:crypto';
import type { BrowserContext, Page } from '@playwright/test';
import {
	BulkImportAnswer,
	BulkImportBatchRow,
	BulkImportCustomerRow,
	BulkImportOpeningBillRow,
	BulkImportProductRow,
	BulkImportSupplierRow,
	BulkImportUserRow,
	ListRolesResponse
} from '../../src/lib/api/generated/openapi-zod.ts';
import { fake } from '../support/fake/playwright.ts';
import { answered, asRecord, retryOptions, type Api } from './api.ts';
import {
	cleanup,
	expect,
	expectClean,
	liveEmail,
	liveName,
	signedInAsOwnPerson,
	test,
	watchPage
} from './helpers.ts';
import { asOwnPersonInCompany, hydrated, membershipIdOf, switchOffIfActive } from './flows.ts';
import {
	USERS_BULK,
	addCompanyAdmin,
	apiOf,
	bulkPath,
	callerOf,
	chunkBody,
	commit,
	companyAdmin,
	dryRun,
	importWorkbook,
	landSheet,
	logLine,
	rowOf,
	sent,
	signInAsMember,
	tally,
	workbookFile,
	type Caller,
	type LandingAnswer
} from './import-flows.ts';
import {
	WORKBOOK_SHEETS,
	type WorkbookKindKey
} from '../../src/lib/features/imports/workbook/sheets.ts';

/**
 * The bulk imports on the real Go (ADR 0080, 0081; leadkart-go branch `fix/wbi-final-review`): the team import
 * (`POST /v1/users/bulk`), the five workbook kinds in link order, the BFF's body limit in front of them, a whole v1
 * workbook through Settings → Import a workbook, and the import log. The importer is the company's Administrator, a
 * member the run makes (the file's own staff person adds them and assigns the role; LeadKart staff hold no workbook
 * import permission, BFF_API_CHANGES 5q). Every key and name is `live-<run>-<what>`; members are switched off at the
 * end, imported members start inactive, and no record is deleted. Serial: the log test reads the earlier imports.
 */
signedInAsOwnPerson(import.meta.filename);
test.describe.configure({ mode: 'serial' });

const admin = companyAdmin('imports-admin', 'Importer');

/** The Administrator's own browser, kept from the first test to the last. */
let own: BrowserContext | undefined;
let caller: Caller | undefined;

/** A page of the Administrator's browser, watched like the test's own; the caller reads its fingerprint once. */
async function adminPage(): Promise<Page> {
	const page = await own!.newPage();
	if (!caller) caller = await callerOf(page);
	else caller = { ...caller, page };
	return page;
}

/** The members one team import created, any status (users_http.go:246-252: `?import_id=`). */
async function importedMembers(api: Api, importId: string): Promise<unknown[]> {
	const listed = await answered(
		api,
		'GET',
		`/api/v1/users?status=all&import_id=${importId}`,
		undefined,
		retryOptions()
	);
	return (asRecord(listed.body).users as unknown[]).map((u) => asRecord(u).membership_id);
}

/** The imports the log test reads back: kind, Go's import id and the file it named. */
const imported: Array<{ kind: 'users' | WorkbookKindKey; importId: string; file: string }> = [];

test.beforeAll(async ({ browser, baseURL }) => {
	await asOwnPersonInCompany(browser, baseURL!, (page) => addCompanyAdmin(page, admin));
	own = await signInAsMember(browser, baseURL!, admin);
});

test('team import: a dry run, a commit only with X-Command-Id, and the same command replayed writes nothing twice', async () => {
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	const roles = ListRolesResponse.parse(
		(await answered(api, 'GET', '/api/v1/roles', undefined, retryOptions())).body
	);
	const role = roles.roles.find((r) => r.name === 'Sales Manager');
	expect(role, 'Acme Pharma has the Sales Manager role').toBeDefined();
	const rows = ['team-a', 'team-b'].map((what) =>
		fake(BulkImportUserRow, { email: liveEmail(what), role_ids: [role!.id] })
	);
	// the team import's request always names its import (decode.go:80-84: import_id required, dry run included)
	const importId = randomUUID();
	const file = `${liveName('team')}.csv`;
	const body = (dry: boolean) => ({
		dry_run: dry,
		import_id: importId,
		file_name: file,
		last_chunk: true,
		rows
	});

	const checked = BulkImportAnswer.parse(
		(await answered(api, 'POST', USERS_BULK, body(true), retryOptions())).body
	);
	expect(checked.results.map((r) => r.ok)).toEqual([true, true]);
	// a dry run writes nothing: no member carries the import yet
	expect(await importedMembers(api, importId)).toEqual([]);

	// import_members.go:153-155, answer.go:114-116: a commit without a command id is refused before anything is read
	const bare = await sent(api, 'POST', USERS_BULK, body(false));
	expect(bare.status).toBe(400);
	expect(asRecord(bare.body)).toMatchObject({
		error: 'import_command_id_required',
		errors: { 'X-Command-Id': ['required'] }
	});

	const command = apiOf(caller!, { 'x-command-id': randomUUID() });
	const committed = BulkImportAnswer.parse(
		(await answered(command, 'POST', USERS_BULK, body(false), retryOptions())).body
	);
	expect(committed.results.every((r) => r.ok && typeof r.id === 'string')).toBe(true);

	// the same command again: Go's idempotency middleware answers the stored 2xx (idempotency/middleware.go:25, :214)
	const replay = await answered(command, 'POST', USERS_BULK, body(false), retryOptions());
	expect(BulkImportAnswer.parse(replay.body)).toEqual(committed);

	// one write: exactly the two members the commit named
	expect((await importedMembers(api, importId)).sort()).toEqual(
		committed.results.map((r) => r.id).sort()
	);
	imported.push({ kind: 'users', importId, file });

	// import_members.go:736: created_count is the members written; the last chunk closes the line (importlog/entry.go:215-225)
	await logLine(api, 'users', importId, { created_count: 2, failed_count: 0, status: 'done' });
	expectClean(d);
});

test("the BFF's 1 MiB body limit stands in front of Go's, so Go's own 413 is out of reach", async () => {
	await adminPage();
	const api = apiOf(caller!, { 'content-type': 'application/json' });
	const row = fake(BulkImportSupplierRow, {
		source_key: liveName('limit'),
		kind: 'Packing',
		state: 'Punjab'
	});
	const json = JSON.stringify(chunkBody(true, { file: `${liveName('limit')}.xlsx`, rows: [row] }));
	// JSON whitespace between the members: the same chunk, `bytes` long
	const padded = (bytes: number) =>
		`{${' '.repeat(bytes - Buffer.byteLength(json))}${json.slice(1)}`;
	const LIMIT = 1 << 20; // playwright.live.config.ts BODY_SIZE_LIMIT 1M; Go: httpmw/bodylimit.go:8, decode.go:45

	// one byte over: SvelteKit refuses it (413) before the proxy reads it, so Go never sees it and its
	// import_chunk_too_large (contract.go:123, answer.go:87-89) cannot reach the browser
	const over = await sent(api, 'POST', bulkPath('suppliers'), padded(LIMIT + 1));
	// (the answer is SvelteKit's own 413, not a body the test can pin: its shape follows the request's Accept)
	expect(over.status).toBe(413);

	// exactly at the limit: the BFF forwards it and Go judges the row (decode.go:42-54 reads up to the limit)
	const at = await sent(api, 'POST', bulkPath('suppliers'), padded(LIMIT));
	expect(at.status).toBe(200);
});

test('the five workbook kinds land in link order: dry runs assume the keys an earlier sheet lands, then the commits', async () => {
	const page = await adminPage();
	const d = watchPage(page);
	const key = (what: string) => liveName(`wb-${what}`);
	const file = (kind: WorkbookKindKey) => `${liveName(kind)}.xlsx`;
	const supplier = fake(BulkImportSupplierRow, {
		source_key: key('supplier'),
		kind: 'Packing',
		state: 'Punjab'
	});
	const product = fake(BulkImportProductRow, {
		source_key: key('product'),
		name: liveName('product')
	});
	const batch = fake(BulkImportBatchRow, {
		source_key: key('batch'),
		product_key: key('product'),
		batch_number: 'LIVE1',
		expiry: '2029-12',
		mrp: '120',
		purchase_price: '80',
		opening_stock: '10'
	});
	const customer = fake(BulkImportCustomerRow, {
		source_key: key('customer'),
		name: liveName('customer')
	});
	const bill = fake(BulkImportOpeningBillRow, {
		source_key: key('bill'),
		party_kind: 'Customer',
		party_key: key('customer'),
		entry: 'Bill',
		bill_number: liveName('inv'),
		bill_date: '2026-03-31',
		open_amount: '1500'
	});

	// every dry run first, as the importer lands a workbook
	const suppliersChecked = await dryRun(caller!, 'suppliers', {
		file: file('suppliers'),
		rows: [supplier]
	});
	expect(rowOf(suppliersChecked).state).toBe('created');
	const productsChecked = await dryRun(caller!, 'products', {
		file: file('products'),
		rows: [product]
	});
	expect(rowOf(productsChecked).state).toBe('incomplete');

	// a batch whose product is in no import yet waits for it (triage.go:94-105, import_batches.go:230-240) ...
	const waiting = await dryRun(caller!, 'batches', { file: file('batches'), rows: [batch] });
	expect(rowOf(waiting)).toMatchObject({
		state: 'to_fix',
		reasons: [
			{
				code: 'waiting_for',
				field: 'product_key',
				ref: { kind: 'products', source_key: key('product') }
			}
		]
	});
	// ... and lands once the dry run assumes the products sheet lands it (import_batches.go:220-224)
	const assume = { products: [key('product')] };
	const batchesChecked = await dryRun(caller!, 'batches', {
		file: file('batches'),
		rows: [batch],
		assume
	});
	expect(rowOf(batchesChecked).state).not.toBe('to_fix');

	// a commit never assumes (landing.go:184-199: errors.assume_keys ["invalid"])
	const assumingCommit = await sent(
		apiOf(caller!, { 'x-command-id': randomUUID() }),
		'POST',
		bulkPath('batches'),
		chunkBody(false, {
			file: file('batches'),
			rows: [batch],
			importId: batchesChecked.import_id,
			assume
		})
	);
	expect(assumingCommit.status).toBe(400);
	expect(asRecord(assumingCommit.body)).toMatchObject({
		error: 'import_request_invalid',
		errors: { assume_keys: ['invalid'] }
	});

	// the commits, in link order
	const suppliers = await commit(caller!, 'suppliers', {
		file: file('suppliers'),
		rows: [supplier],
		importId: suppliersChecked.import_id
	});
	// a Packing supplier needs no licence; the state is the one field it may not lack (import_suppliers.go:379-380)
	expect(rowOf(suppliers)).toMatchObject({ state: 'created', id: expect.any(String) });
	const products = await commit(caller!, 'products', {
		file: file('products'),
		rows: [product],
		importId: productsChecked.import_id
	});
	// a product needs a SKU (its key) and a name; the catalogue fields it lacks are gaps (product_import.go:19-31)
	expect(rowOf(products).state).toBe('incomplete');
	expect(rowOf(products).missing_fields?.map((g) => g.field)).toContain('hsn_code');
	const batches = await commit(caller!, 'batches', {
		file: file('batches'),
		rows: [batch],
		importId: batchesChecked.import_id
	});
	expect(['created', 'incomplete']).toContain(rowOf(batches).state);
	expect(rowOf(batches).id).toEqual(expect.any(String));
	const customers = await landSheet(caller!, 'customer_accounts', {
		file: file('customer_accounts'),
		rows: [customer]
	});
	// an imported customer may have no phone; it is a gap that blocks calling (import_customer_rows.go:97)
	expect(rowOf(customers).state).toBe('incomplete');
	expect(rowOf(customers).missing_fields).toContainEqual(
		expect.objectContaining({ field: 'phone' })
	);
	const bills = await landSheet(caller!, 'opening_bills', {
		file: file('opening_bills'),
		rows: [bill]
	});
	expect(rowOf(bills)).toMatchObject({ state: 'created', id: expect.any(String) });

	// a key an earlier import landed is already there, with its record (triage.go:42-73, rule 3)
	const again = await landSheet(caller!, 'suppliers', {
		file: `${liveName('suppliers-again')}.xlsx`,
		rows: [supplier]
	});
	expect(rowOf(again)).toMatchObject({ state: 'already_there', id: rowOf(suppliers).id });

	const landed: Array<[WorkbookKindKey, LandingAnswer]> = [
		['suppliers', suppliers],
		['products', products],
		['batches', batches],
		['customer_accounts', customers],
		['opening_bills', bills]
	];
	for (const [kind, answer] of landed)
		imported.push({ kind, importId: answer.import_id, file: file(kind) });
	expectClean(d);
});

test('a whole v1 workbook through Settings → Import a workbook: every sheet lands and the run shows what Go made of it', async () => {
	const page = await adminPage();
	const d = watchPage(page);
	const key = (what: string) => liveName(`book-${what}`);
	const book = workbookFile(`${liveName('book')}.xlsx`, {
		suppliers: [
			fake(BulkImportSupplierRow, { source_key: key('supplier'), kind: 'Packing', state: 'Punjab' })
		],
		products: [
			fake(BulkImportProductRow, { source_key: key('product'), name: liveName('book-product') })
		],
		batches: [
			fake(BulkImportBatchRow, {
				source_key: key('batch'),
				product_key: key('product'),
				batch_number: 'LIVE2',
				expiry: '2029-12',
				mrp: '90',
				purchase_price: '60',
				opening_stock: '5'
			})
		],
		customer_accounts: [
			fake(BulkImportCustomerRow, { source_key: key('customer'), name: liveName('book-customer') })
		],
		opening_bills: [
			fake(BulkImportOpeningBillRow, {
				source_key: key('bill'),
				party_kind: 'Customer',
				party_key: key('customer'),
				entry: 'Bill',
				bill_number: liveName('book-inv'),
				bill_date: '2026-03-31',
				open_amount: '700'
			})
		]
	});

	await page.goto('/settings/tenant/profile');
	await hydrated(page);
	await page.getByRole('link', { name: 'Import a workbook' }).click();
	await page.waitForURL(/\/settings\/import$/);
	await hydrated(page);
	await expect(
		page.getByRole('heading', { level: 1, name: 'Import a company workbook' })
	).toBeVisible();
	const commits = await importWorkbook(page, book);

	const run = page.getByRole('table', { name: 'What each sheet became' });
	for (const [kind, sheet] of Object.entries(WORKBOOK_SHEETS) as Array<
		[WorkbookKindKey, (typeof WORKBOOK_SHEETS)[WorkbookKindKey]]
	>) {
		const answer = commits.get(kind);
		expect(answer, `${sheet.sheet}: Go answered its commit`).toBeDefined();
		const counts = tally(answer!);
		expect(counts.to_fix, `${sheet.sheet}: nothing to fix`).toBe(0);
		const row = run
			.getByRole('row')
			.filter({ has: page.getByRole('cell', { name: sheet.sheet, exact: true }) });
		await expect(row.getByRole('cell')).toHaveText([
			sheet.sheet,
			String(counts.created),
			String(counts.incomplete),
			String(counts.already_there),
			String(counts.to_fix),
			'Imported'
		]);
	}
	expectClean(d);
});

test("the import log names each import and its importer, and a kind's import page lists it under Past imports", async () => {
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	const me = await membershipIdOf(api, admin.email);
	for (const { kind, importId, file } of imported) {
		// a member imports as their membership, never as support (authn/import_actor.go:16-27)
		await logLine(api, kind, importId, {
			file_name: file,
			by_support: false,
			actor_membership_id: me
		});
	}

	const suppliers = imported.find((i) => i.kind === 'suppliers')!;
	await page.goto('/purchase/import/suppliers');
	await hydrated(page);
	const past = page.getByRole('table', { name: 'Past imports' });
	const line = past.getByRole('row').filter({ hasText: suppliers.file });
	await expect(line).toBeVisible();
	await expect(line).toContainText(admin.last);
	expectClean(d);
});

test.afterAll(async ({ browser, baseURL }) => {
	await own?.close().catch(() => undefined);
	// the imported members were never activated (inactive); only the run's Administrator is switched off
	await asOwnPersonInCompany(browser, baseURL!, (page) =>
		cleanup(`member ${admin.email}`, () => switchOffIfActive(page, admin.email))
	);
});
