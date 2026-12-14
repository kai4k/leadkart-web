import type { BrowserContext, Page } from '@playwright/test';
import {
	CustomerAccountImportRow,
	CustomerImportRow,
	OpeningReceivableImportRow,
	BulkImportProductRow,
	DataCompleteness,
	OpeningReceivableDto
} from '../../src/lib/api/generated/openapi-zod.ts';
import { fake } from '../support/fake/playwright.ts';
import { answered, asRecord, retryOptions, type Api } from './api.ts';
import {
	cleanup,
	expect,
	expectClean,
	liveApi,
	liveName,
	signedInAsOwnPerson,
	test,
	watchPage
} from './helpers.ts';
import {
	asOwnPersonInCompany,
	COMPANY,
	enterCompany,
	hydrated,
	scopeFingerprint,
	switchOffIfActive
} from './flows.ts';
import {
	addCompanyAdmin,
	apiOf,
	callerOf,
	companyAdmin,
	landSheet,
	rowOf,
	sent,
	signInAsMember,
	type Caller
} from './import-flows.ts';

/**
 * What an import leaves to complete, on the real Go (leadkart-go conf/main 05970927): `GET /v1/data-completeness`
 * and Home's "Complete your data" card and page, an opening receivable an Open bills sheet creates (Payments → Due
 * opens it as a record of its own), the refusals of an action a missing field stops, and Home's first screen in the
 * server's HTML. The importer is the company's Administrator, a member the run makes; the file's own staff person
 * reads the counts inside the company. Every key and name is `live-<run>-<what>`; nothing is deleted. Serial: the
 * later tests read what the first imported.
 */
signedInAsOwnPerson(import.meta.filename);
test.describe.configure({ mode: 'serial' });

const admin = companyAdmin('completeness-admin', 'Completer');

let own: BrowserContext | undefined;
let caller: Caller | undefined;

async function adminPage(): Promise<Page> {
	const page = await own!.newPage();
	caller = caller ? { ...caller, page } : await callerOf(page);
	return page;
}

const customerName = liveName('due-customer');
const billNumber = liveName('due-inv');
/** The opening receivable the Open bills sheet created (the landed row's record). */
let openingId = '';

type Completeness = ReturnType<typeof DataCompleteness.parse>;

const completeness = async (api: Api): Promise<Completeness> =>
	DataCompleteness.parse(
		(await answered(api, 'GET', '/api/v1/data-completeness', undefined, retryOptions())).body
	);

/** The card's lines (completeness view-models `cardLines`): the company's gaps and then the records', blocking first. */
function cardKeys(dto: Completeness, max = 3): string[] {
	const all = [
		...dto.company.missing.map((g) => ({
			key: `company.${g.field}`,
			blocking: g.blocks.length > 0
		})),
		...dto.fields.map((g) => ({ key: `${g.kind}.${g.field}`, blocking: g.blocks.length > 0 }))
	];
	return [...all.filter((l) => l.blocking), ...all.filter((l) => !l.blocking)]
		.slice(0, max)
		.map((l) => l.key);
}

test.beforeAll(async ({ browser, baseURL }) => {
	await asOwnPersonInCompany(browser, baseURL!, (page) => addCompanyAdmin(page, admin));
	own = await signInAsMember(browser, baseURL!, admin);
});

test('an import leaves gaps: data-completeness counts them, for the company and for staff inside it', async ({
	page,
	diag
}) => {
	const adminTab = await adminPage();
	const d = watchPage(adminTab);
	const key = (what: string) => liveName(`gaps-${what}`);
	// a product with no HSN, a customer with no phone, and what the customer owed at the cut-over
	await landSheet(caller!, 'products', {
		file: `${liveName('gaps-products')}.xlsx`,
		rows: [
			fake(BulkImportProductRow, { source_key: key('product'), name: liveName('gaps-product') })
		]
	});
	await landSheet(caller!, 'customers', {
		file: `${liveName('gaps-customers')}.xlsx`,
		rows: [fake(CustomerImportRow, { source_key: key('customer'), name: customerName })]
	});
	// a customer's open bill names the customer's account by the same key, so the account lands first
	// (orders/app/command/import_opening_receivables.go:178-206)
	await landSheet(caller!, 'customer_accounts', {
		file: `${liveName('gaps-accounts')}.xlsx`,
		rows: [fake(CustomerAccountImportRow, { source_key: key('customer') })]
	});
	const bills = await landSheet(caller!, 'opening_receivables', {
		file: `${liveName('gaps-bills')}.xlsx`,
		rows: [
			fake(OpeningReceivableImportRow, {
				source_key: key('bill'),
				party_key: key('customer'),
				entry: 'Bill',
				bill_number: billNumber,
				bill_date: '2026-03-31',
				open_amount: '1500'
			})
		]
	});
	expect(rowOf(bills).state).toBe('created');
	openingId = rowOf(bills).id!;

	// completeness_http.go:26 (home.data_completeness.view: tenant.admin implies it)
	const counts = await completeness(apiOf(caller!));
	expect(counts.fields).toContainEqual(
		expect.objectContaining({ kind: 'product', field: 'hsn_code' })
	);
	expect(counts.fields).toContainEqual(
		expect.objectContaining({
			kind: 'customer',
			field: 'phone',
			blocks: expect.arrayContaining(['calling'])
		})
	);
	expect(counts.kinds.find((k) => k.kind === 'product')?.incomplete).toBeGreaterThanOrEqual(1);
	expectClean(d);

	// LeadKart staff read the counts inside the company through the company-view permission (completeness_http.go:18-20)
	await enterCompany(page);
	const staff = liveApi(page, await scopeFingerprint(page));
	const seen = await completeness(staff);
	expect(seen.fields).toContainEqual(
		expect.objectContaining({ kind: 'product', field: 'hsn_code' })
	);
	expectClean(diag);
});

test('Home\'s "Complete your data" card shows the gaps that stop work first, and the page counts each', async () => {
	const page = await adminPage();
	const d = watchPage(page);
	const counts = await completeness(apiOf(caller!));

	await page.goto('/home');
	await hydrated(page);
	const card = page.getByRole('list', { name: 'What your data is missing' });
	await card.scrollIntoViewIfNeeded();
	await expect(card.locator('li[data-line]')).toHaveCount(cardKeys(counts).length);
	expect(
		await card
			.locator('li[data-line]')
			.evaluateAll((els) => els.map((e) => e.getAttribute('data-line')))
	).toEqual(cardKeys(counts));

	const hsn = counts.fields.find((g) => g.kind === 'product' && g.field === 'hsn_code')!;
	await page.goto('/home/complete-your-data');
	await hydrated(page);
	await expect(page.locator('li[data-line="product.hsn_code"]')).toContainText(
		`${new Intl.NumberFormat('en-IN').format(hsn.records)} product`
	);
	expectClean(d);
});

test('an Open bills row is an opening receivable: Payments → Due opens it as its own record', async () => {
	const page = await adminPage();
	const d = watchPage(page);
	// opening_receivables_http.go (GET /v1/orders/opening-receivables/{id}, orders/ports/http.go:149)
	const opening = OpeningReceivableDto.parse(
		(
			await answered(
				apiOf(caller!),
				'GET',
				`/api/v1/orders/opening-receivables/${openingId}`,
				undefined,
				retryOptions()
			)
		).body
	);
	expect(opening).toMatchObject({
		kind: 'bill',
		number: billNumber,
		customer_name: customerName,
		open_paise: 150_000
	});

	await page.goto('/payments/due');
	await hydrated(page);
	await page.getByRole('searchbox', { name: 'Search by customer name' }).fill(customerName);
	const row = page.getByTestId('due-list').locator(`a[href^="/payments/due/opening/${openingId}"]`);
	await row.click();
	await page.waitForURL(new RegExp(`/payments/due/opening/${openingId}`));
	await expect(page.getByTestId('opening-detail')).toContainText(billNumber);
	expectClean(d);
});

test('an action a gap stops is refused: a payment without its method, a call to a customer with no phone', async () => {
	await adminPage();
	const api = apiOf(caller!);
	// payment.go:180-185 (a method outside the catalogue is ErrInvalid), opening_receivables_http.go:117-118: 422
	// validation_failed, not missing_field (that code is the completeness gaps' only, completenesshttp/problem.go:16)
	const payment = await sent(
		api,
		'POST',
		`/api/v1/orders/opening-receivables/${openingId}/payments`,
		{
			kind: 'full',
			amount_paise: 10_000
		}
	);
	expect(payment.status).toBe(422);
	expect(asRecord(payment.body).error).toBe('validation_failed');

	// the imported customer has no phone: a call names the gap (crmlead/import.go:115-123, crm/ports/http.go:526)
	const opening = OpeningReceivableDto.parse(
		(
			await answered(
				api,
				'GET',
				`/api/v1/orders/opening-receivables/${openingId}`,
				undefined,
				retryOptions()
			)
		).body
	);
	const call = await sent(api, 'POST', `/api/v1/crm/leads/${opening.customer_lead_id}/calls`, {
		outcome: 'no_answer'
	});
	expect(call.status).toBe(422);
	expect(asRecord(call.body)).toMatchObject({
		error: 'missing_field',
		missing: {
			kind: 'customer',
			record_id: opening.customer_lead_id,
			field: 'phone',
			action: 'calling'
		}
	});
});

test("Home's first screen is in the server's HTML: the summary read from Go rides the page", async () => {
	// a plain GET with the session's cookies and no browser: what the server rendered (first-screen.ts)
	const response = await own!.request.get('/home');
	expect(response.status()).toBe(200);
	const html = await response.text();
	const fetched = [
		...html.matchAll(
			/<script type="application\/json" data-sveltekit-fetched data-url="([^"]*)"[^>]*>([\s\S]*?)<\/script>/g
		)
	];
	const summary = fetched.find(([, url]) => url!.includes('/api/v1/home/summary'));
	expect(summary, 'the Home summary was read on the server and inlined').toBeDefined();
	const inlined = JSON.parse(summary![2]!) as { status: number; body: string };
	expect(inlined.status).toBe(200);
	expect(asRecord(JSON.parse(inlined.body)).company_name).toBe(COMPANY);
	// the greeting's company line ("<today> · Acme Pharma") is rendered from it
	expect(html).toContain(`· ${COMPANY}`);
});

test.afterAll(async ({ browser, baseURL }) => {
	await own?.close().catch(() => undefined);
	await asOwnPersonInCompany(browser, baseURL!, (page) =>
		cleanup(`member ${admin.email}`, () => switchOffIfActive(page, admin.email))
	);
});
