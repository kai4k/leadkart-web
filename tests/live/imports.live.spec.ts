import { randomUUID } from 'node:crypto';
import type { BrowserContext, Page, Request } from '@playwright/test';
import {
	BulkImportAnswer,
	BulkImportBatchRow,
	BulkImportOpeningPayableRow,
	CustomerAccountImportRow,
	CustomerImportRow,
	OpeningReceivableImportRow,
	BulkImportProductRow,
	BulkImportSupplierRow,
	BulkImportUserRow,
	ListRolesResponse,
	PurchasePayablePage,
	CustomerAccountDto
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
import { mergeLanded } from '../../src/lib/features/imports/workbook/route.ts';

/**
 * The bulk imports on the real Go (ADR 0080, 0081; leadkart-go conf/main 05970927): the team import
 * (`POST /v1/users/bulk`), the workbook kinds in link order (a customer's open bill names the customer's account),
 * customers then accounts, an opening payable in Purchase, the continue after a refused team chunk, the BFF's body limit
 * in front of them, a whole v1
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

/** The company's Sales Manager role (GET /roles), the one the team import rows name. */
async function salesManager(api: Api): Promise<string> {
	const roles = ListRolesResponse.parse(
		(await answered(api, 'GET', '/api/v1/roles', undefined, retryOptions())).body
	);
	const role = roles.roles.find((r) => r.name === 'Sales Manager');
	expect(role, 'Acme Pharma has the Sales Manager role').toBeDefined();
	return role!.id;
}

/** The imports the log test reads back: kind, Go's import id and the file it named. */
const imported: Array<{ kind: 'users' | WorkbookKindKey; importId: string; file: string }> = [];

test.beforeAll(async ({ browser, baseURL }) => {
	await asOwnPersonInCompany(browser, baseURL!, (page) => addCompanyAdmin(page, admin));
	own = await signInAsMember(browser, baseURL!, admin);
});

test('team import: a dry run, a commit only with X-Command-Id, and the same command replayed writes nothing twice', async () => {
	test.setTimeout(120_000);
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	const role = await salesManager(api);
	const rows = ['team-a', 'team-b'].map((what) =>
		fake(BulkImportUserRow, { email: liveEmail(what), role_ids: [role] })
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

test('the workbook kinds land in link order: dry runs assume the keys an earlier sheet lands, then the commits', async () => {
	test.setTimeout(120_000);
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
	const customer = fake(CustomerImportRow, {
		source_key: key('customer'),
		name: liveName('customer')
	});
	const bill = fake(OpeningReceivableImportRow, {
		source_key: key('bill'),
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
	const customers = await landSheet(caller!, 'customers', {
		file: file('customers'),
		rows: [customer]
	});
	// an imported customer may have no phone; it is a gap that blocks calling (import_customer_rows.go:97)
	expect(rowOf(customers).state).toBe('incomplete');
	expect(rowOf(customers).missing_fields).toContainEqual(
		expect.objectContaining({ field: 'phone' })
	);
	// a customer's open bill names the customer's ACCOUNT by the same key (import_opening_receivables.go:178-206): until the
	// account has landed the bill waits for it, and a dry run lands it once it assumes the account
	const billRow = { file: file('opening_receivables'), rows: [bill] };
	expect(rowOf(await dryRun(caller!, 'opening_receivables', billRow))).toMatchObject({
		state: 'to_fix',
		reasons: [
			{
				code: 'waiting_for',
				field: 'party_key',
				ref: { kind: 'customer_accounts', source_key: key('customer') }
			}
		]
	});
	expect(
		rowOf(
			await dryRun(caller!, 'opening_receivables', {
				...billRow,
				assume: { customer_accounts: [key('customer')] }
			})
		).state
	).toBe('created');
	const accounts = await landSheet(caller!, 'customer_accounts', {
		file: file('customer_accounts'),
		rows: [fake(CustomerAccountImportRow, { source_key: key('customer') })]
	});
	expect(rowOf(accounts)).toMatchObject({ state: 'created', id: rowOf(customers).id });
	const bills = await landSheet(caller!, 'opening_receivables', {
		file: file('opening_receivables'),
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
		['customers', customers],
		['customer_accounts', accounts],
		['opening_receivables', bills]
	];
	for (const [kind, answer] of landed)
		imported.push({ kind, importId: answer.import_id, file: file(kind) });
	expectClean(d);
});

test('a whole v1 workbook through Settings → Import a workbook: every sheet lands and the run shows what Go made of it', async () => {
	test.setTimeout(180_000);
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
		customers: [
			fake(CustomerImportRow, { source_key: key('customer'), name: liveName('book-customer') })
		],
		open_bills: [
			{
				...fake(OpeningReceivableImportRow, {
					source_key: key('bill'),
					party_key: key('customer'),
					entry: 'Bill',
					bill_number: liveName('book-inv'),
					bill_date: '2026-03-31',
					open_amount: '700'
				}),
				party_kind: 'Customer'
			},
			// a supplier's bill: the same sheet lands it as Purchase's opening payable
			{
				...fake(BulkImportOpeningPayableRow, {
					source_key: key('payable'),
					party_key: key('supplier'),
					entry: 'Bill',
					bill_number: liveName('book-pay'),
					bill_date: '2026-03-31',
					open_amount: '300'
				}),
				party_kind: 'Supplier'
			}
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
	for (const sheet of Object.values(WORKBOOK_SHEETS)) {
		// every kind the sheet lands as answered its own commit (Customers: customers and accounts; Open bills:
		// receivables and payables), and a row's answer is the worst of its kinds' (route.ts mergeLanded)
		const rows = new Map<string, LandingAnswer['results'][number]>();
		for (const route of sheet.kinds) {
			const answer = commits.get(route.kind);
			expect(answer, `${sheet.sheet}: Go answered its ${route.kind} commit`).toBeDefined();
			expect(tally(answer!).to_fix, `${sheet.sheet}: ${route.kind} has nothing to fix`).toBe(0);
			expect(
				answer!.results.length,
				`${sheet.sheet}: ${route.kind} answered its rows`
			).toBeGreaterThan(0);
			for (const row of answer!.results) {
				const earlier = rows.get(row.source_key);
				rows.set(row.source_key, earlier ? mergeLanded(earlier, row) : row);
			}
		}
		const counts = tally({ import_id: '', results: [...rows.values()] });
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

test('live: customers then accounts', async () => {
	test.setTimeout(120_000);
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	const key = liveName('acct-customer');
	const name = liveName('acct-customer-name');
	const customer = fake(CustomerImportRow, { source_key: key, name });
	// a limit of ₹25,000 and 45 days: the account's own terms (customer_accounts: credit_limit, terms_days)
	const account = fake(CustomerAccountImportRow, {
		source_key: key,
		credit_limit: '25000',
		terms_days: '45'
	});
	const file = (kind: WorkbookKindKey) => `${liveName(`acct-${kind}`)}.xlsx`;

	// the account names its customer by the same key (import_customer_accounts.go:171-196, Parents.Link at
	// triage.go:90-100): until the customer has landed the row waits for it ...
	const waiting = await dryRun(caller!, 'customer_accounts', {
		file: file('customer_accounts'),
		rows: [account]
	});
	expect(rowOf(waiting)).toMatchObject({
		state: 'to_fix',
		reasons: [{ code: 'waiting_for', ref: { kind: 'customers', source_key: key } }]
	});
	// ... and a dry run lands it once it assumes the customer (import_customer_accounts.go:184), with no record yet
	const assumed = rowOf(
		await dryRun(caller!, 'customer_accounts', {
			file: file('customer_accounts'),
			rows: [account],
			assume: { customers: [key] }
		})
	);
	expect(assumed.state).toBe('created');
	expect(assumed.id).toBeUndefined();

	// the customer first (CRM: its lead id is the record), then its account (Orders), which is that lead's account
	const customers = await landSheet(caller!, 'customers', {
		file: file('customers'),
		rows: [customer]
	});
	const lead = rowOf(customers).id!;
	expect(rowOf(customers)).toMatchObject({ state: 'incomplete', id: expect.any(String) });
	const accounts = await landSheet(caller!, 'customer_accounts', {
		file: file('customer_accounts'),
		rows: [account]
	});
	expect(rowOf(accounts)).toMatchObject({ state: 'created', id: lead });

	// Orders holds the account under the customer's lead (GET /orders/customer-accounts/{leadId}, orders/ports/http.go
	// "customer-accounts"; gate orders.payments.read, which tenant.admin implies): 45 days and ₹25,000 in paise
	const read = CustomerAccountDto.parse(
		(
			await answered(
				api,
				'GET',
				`/api/v1/orders/customer-accounts/${lead}`,
				undefined,
				retryOptions()
			)
		).body
	);
	expect(read).toMatchObject({
		customer_lead_id: lead,
		customer_name: name,
		terms_days: 45,
		limit_paise: 2_500_000
	});

	// the same key again, in another import: the account is already there (triage.go:67-70, rule 3)
	const again = await landSheet(caller!, 'customer_accounts', {
		file: file('customer_accounts'),
		rows: [account]
	});
	expect(rowOf(again).state).toBe('already_there');
	expectClean(d);
});

test('live: an opening payable lands in Purchase', async () => {
	test.setTimeout(120_000);
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	const supplierKey = liveName('pay-supplier');
	const supplierName = liveName('pay-supplier-name');
	const billNumber = liveName('pay-inv');
	const supplier = fake(BulkImportSupplierRow, {
		source_key: supplierKey,
		name: supplierName,
		kind: 'Packing',
		state: 'Punjab'
	});
	// a supplier's bill names the supplier by its source key (import_opening_payables.go:202-239); a bill needs its
	// number and date, and a due date it lacks is the bill date plus the supplier's terms (import_opening_payable_rows.go)
	const bill = fake(BulkImportOpeningPayableRow, {
		source_key: liveName('pay-bill'),
		party_key: supplierKey,
		entry: 'Bill',
		bill_number: billNumber,
		bill_date: '2026-03-31',
		due_date: '2026-04-30',
		open_amount: '2500.50'
	});
	const file = (kind: WorkbookKindKey) => `${liveName(`pay-${kind}`)}.xlsx`;

	// until the supplier has landed the bill waits for it (import_opening_payables.go:226-236: party_key, waiting_for)
	const waiting = await dryRun(caller!, 'opening_payables', {
		file: file('opening_payables'),
		rows: [bill]
	});
	expect(rowOf(waiting)).toMatchObject({
		state: 'to_fix',
		reasons: [
			{
				code: 'waiting_for',
				field: 'party_key',
				ref: { kind: 'suppliers', source_key: supplierKey }
			}
		]
	});

	const suppliers = await landSheet(caller!, 'suppliers', {
		file: file('suppliers'),
		rows: [supplier]
	});
	const supplierId = rowOf(suppliers).id!;
	expect(rowOf(suppliers).state).toBe('created');
	const payables = await landSheet(caller!, 'opening_payables', {
		file: file('opening_payables'),
		rows: [bill]
	});
	expect(rowOf(payables)).toMatchObject({ state: 'created', id: expect.any(String) });

	// Purchase lists it among what the company owes: an `opening_bill` of the supplier, the old books' number as its
	// invoice number, the open amount (₹2,500.50) as total and outstanding (purchase/adapters/db/bills.sql.go:396-399;
	// GET /purchase/payables, payments_http.go:30, gate purchase.payments.read)
	const listed = PurchasePayablePage.parse(
		(
			await answered(
				api,
				'GET',
				`/api/v1/purchase/payables?supplier_id=${supplierId}`,
				undefined,
				retryOptions()
			)
		).body
	);
	expect(listed.items.find((i) => i.id === rowOf(payables).id)).toMatchObject({
		kind: 'opening_bill',
		supplier_id: supplierId,
		supplier_name: supplierName,
		invoice_no: billNumber,
		bill_date: '2026-03-31',
		due_on: '2026-04-30',
		total_paise: 250_050,
		outstanding_paise: 250_050
	});
	imported.push(
		{ kind: 'suppliers', importId: suppliers.import_id, file: file('suppliers') },
		{ kind: 'opening_payables', importId: payables.import_id, file: file('opening_payables') }
	);
	expectClean(d);
});

// PROVES (Go's half only): a refused commit stops the import in the log, and a commit under the same import id
// continues and finishes it, with the counts. It sends the requests the web's runner sends (one chunk, last_chunk true)
// but by hand: the web's own re-check and continue is the next test.
test('live: continue after a stop: a refused team chunk stops the import, and the corrected chunk under the same import id continues it', async () => {
	test.setTimeout(120_000);
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	const role = await salesManager(api);
	const importId = randomUUID();
	const file = `${liveName('team-continue')}.csv`;
	const good = fake(BulkImportUserRow, { email: liveEmail('team-c1'), role_ids: [role] });
	const bad = fake(BulkImportUserRow, { email: 'not-an-email', role_ids: [role] });
	const chunk = (dry: boolean, rows: unknown[], last: boolean) => ({
		dry_run: dry,
		import_id: importId,
		file_name: file,
		last_chunk: last,
		rows
	});
	const command = () => apiOf(caller!, { 'x-command-id': randomUUID() });

	// a commit with one failing row writes nothing and is refused whole: 422 import_chunk_refused with every row's
	// result (bulkimporthttp/answer.go:21-24, :54-61; import_members.go:181-188)
	const refused = await sent(command(), 'POST', USERS_BULK, chunk(false, [good, bad], true));
	expect(refused.status).toBe(422);
	expect(asRecord(refused.body).error).toBe('import_chunk_refused');
	expect(asRecord(refused.body).results).toMatchObject([
		{ index: 0, ok: true },
		{ index: 1, ok: false, errors: { email: ['invalid'] } }
	]);
	expect(await importedMembers(api, importId)).toEqual([]);
	// the refusal is recorded: the import reads stopped, a failed row, nothing created (importlog/entry.go:199-231,
	// import_members.go:200-212)
	await logLine(api, 'users', importId, { status: 'stopped', created_count: 0, failed_count: 1 });

	// "Re-check and continue": the corrected rows are judged again (a dry run writes nothing) ...
	const fixed = fake(BulkImportUserRow, { email: liveEmail('team-c2'), role_ids: [role] });
	const checked = BulkImportAnswer.parse(
		(await answered(api, 'POST', USERS_BULK, chunk(true, [good, fixed], true), retryOptions())).body
	);
	expect(checked.results.map((r) => r.ok)).toEqual([true, true]);
	expect(await importedMembers(api, importId)).toEqual([]);

	// ... and the commit under the same import id and a command id of its own lands both: a committed chunk runs the
	// import again and the last one finishes it (importlog/entry.go:199-231); the failed row of the refusal stays counted
	const continued = BulkImportAnswer.parse(
		(
			await answered(
				command(),
				'POST',
				USERS_BULK,
				chunk(false, [good, fixed], true),
				retryOptions()
			)
		).body
	);
	expect(continued.results.every((r) => r.ok && typeof r.id === 'string')).toBe(true);
	expect(await importedMembers(api, importId)).toHaveLength(2);
	await logLine(api, 'users', importId, { status: 'done', created_count: 2, failed_count: 1 });
	imported.push({ kind: 'users', importId, file });
	expectClean(d);
});

// PROVES (the web against real Go): the runner's Approve, its stop on Go's refusal, "Re-check and continue" (the dry runs of
// the rows not created, the same import id) and a second Approve, through Settings → Team → Import. The refusal is real:
// a row Go judged ready is made a member by another import between the check and Approve (already_member at the commit).
test('live: the Team import page stops on a refused chunk, and Re-check and continue finishes it', async () => {
	test.setTimeout(180_000);
	const page = await adminPage();
	const d = watchPage(page);
	const api = apiOf(caller!);
	const role = await salesManager(api);
	const emails = { kept: liveEmail('team-ui-a'), taken: liveEmail('team-ui-b') };
	// the template's headers (Mobile included), so the page opens on Values
	const csv = [
		['First name', 'Last name', 'Email', 'Role', 'Reports to (email)', 'Mobile'],
		['Live', 'Kept', emails.kept, 'Sales Manager', '', ''],
		['Live', 'Taken', emails.taken, 'Sales Manager', '', '']
	]
		.map((row) => row.join(','))
		.join('\n');
	const file = `${liveName('team-ui')}.csv`;
	const importIds = new Set<string>();
	// only the page's calls for this file (the other import below is made by the API, and no other file is on this page)
	const collect = (r: Request) => {
		if (r.method() !== 'POST' || new URL(r.url()).pathname !== USERS_BULK) return;
		const body = r.postDataJSON() as { import_id: string; file_name: string };
		if (body.file_name === file) importIds.add(body.import_id);
	};
	page.on('request', collect);

	await page.goto('/settings/users/import');
	await hydrated(page);
	await expect(page.getByRole('heading', { level: 1, name: 'Import team' })).toBeVisible();
	await page.locator('input[type="file"]').setInputFiles({
		name: file,
		mimeType: 'text/csv',
		buffer: Buffer.from(csv, 'utf8')
	});
	await page.getByRole('button', { name: 'Check rows' }).click();
	const summary = page.getByText(/^[\d,]+ rows? · /).first();
	await expect(summary).toHaveText('2 rows · 2 ready · 0 need a fix');

	// between the check and Approve, the second row's person becomes a member through another import
	const other = BulkImportAnswer.parse(
		(
			await answered(
				apiOf(caller!, { 'x-command-id': randomUUID() }),
				'POST',
				USERS_BULK,
				{
					dry_run: false,
					import_id: randomUUID(),
					file_name: `${liveName('team-ui-other')}.csv`,
					last_chunk: true,
					rows: [fake(BulkImportUserRow, { email: emails.taken, role_ids: [role] })]
				},
				retryOptions()
			)
		).body
	);
	expect(other.results[0]!.ok).toBe(true);

	await page.getByRole('button', { name: 'Approve 2' }).click();
	await expect(
		page.getByText(/The import stopped at chunk 1: A row in it needs a fix/)
	).toBeVisible();
	const [importId] = [...importIds] as [string];
	expect(importIds.size, 'one import id for the whole run, the refused chunk included').toBe(1);
	await logLine(api, 'users', importId, { status: 'stopped', created_count: 0, failed_count: 1 });

	// Re-check and continue: every row not created is judged again; the taken one is a member now
	await page.getByRole('button', { name: 'Re-check and continue' }).click();
	await expect(summary).toHaveText('2 rows · 1 ready · 1 needs a fix');
	await page.getByRole('button', { name: 'Leave out row 3' }).click();
	await page.getByRole('button', { name: 'Approve 1' }).click();
	await expect(
		page
			.locator('dl', { has: page.getByText('Created', { exact: true }) })
			.locator('dd')
			.first()
	).toHaveText('1');
	expect(importIds.size, 'the continue kept the import id').toBe(1);
	await logLine(api, 'users', importId, { status: 'done', created_count: 1, failed_count: 1 });
	expect(await importedMembers(api, importId)).toHaveLength(1);
	page.off('request', collect);
	// exactly one refusal, and only this one: the refused chunk is Go's 422 for the row another import took first
	const refused = `POST ${USERS_BULK} -> 422`;
	expect(d.api4xx).toEqual([refused]);
	expectClean(d, { allow4xx: [refused] });
});

test("the import log names each import and its importer, and a kind's import page lists it under Past imports", async () => {
	test.setTimeout(180_000);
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
