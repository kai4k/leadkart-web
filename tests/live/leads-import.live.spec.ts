import type { BrowserContext, Page } from '@playwright/test';
import { utils, write } from 'xlsx';
import {
	cleanup,
	expect,
	expectClean,
	liveName,
	livePhone,
	signedInAsOwnPerson,
	test,
	watchPage
} from './live-spec-actions.ts';
import { asOwnPersonInCompany, hydrated, switchOffIfActive } from './flows.ts';
import {
	addCompanyAdmin,
	callerOf,
	companyAdmin,
	importWorkbook,
	signInAsMember,
	tally,
	type Caller
} from './import-flows.ts';

/**
 * The leads workbook on the real Go (leadkart-go c12e56f2, `POST /crm/leads/bulk` and `/crm/follow-ups/bulk`): a
 * workbook of two leads and three follow-ups lands through Leads → Import leads (leads first, then the follow-ups that
 * name them), and the same file again is `already_there` row for row. The importer is the company's Administrator, a
 * member the run makes. Every key is `live-<run>-<what>`; no record is deleted. Serial: the replay needs the first.
 * Written against the contract; it runs when the live stack is up.
 */
signedInAsOwnPerson(import.meta.filename);
test.describe.configure({ mode: 'serial' });

const admin = companyAdmin('leads-import-admin', 'LeadsImport');

let own: BrowserContext | undefined;
let caller: Caller | undefined;

async function adminPage(): Promise<Page> {
	const page = await own!.newPage();
	caller = caller ? { ...caller, page } : await callerOf(page);
	return page;
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** The two-lead, three-follow-up workbook: a Read me of version 1 and the Leads and Follow-ups sheets. */
function leadsWorkbook(run: string) {
	const lead = (n: number) => `${run}-lead-${n}`;
	const wb = utils.book_new();
	utils.book_append_sheet(wb, utils.aoa_to_sheet([['Workbook version', 1]]), 'Read me');
	utils.book_append_sheet(
		wb,
		utils.aoa_to_sheet([
			['Source key', 'Name', 'Mobile', 'Stage', 'Temperature'],
			[lead(1), liveName('lead one'), livePhone(lead(1)), 'interested', 'hot'],
			[lead(2), liveName('lead two'), livePhone(lead(2)), 'contacted', 'warm']
		]),
		'Leads'
	);
	utils.book_append_sheet(
		wb,
		utils.aoa_to_sheet([
			['Source key', 'Lead key', 'Date', 'Outcome', 'Notes'],
			[`${run}-call-1`, lead(1), '2026-12-10 11:00', 'connected', 'Asked for the rate list'],
			[`${run}-call-2`, lead(1), '2026-12-10 16:30', 'callback requested', ''],
			[`${run}-call-3`, lead(2), '2026-12-05', 'no answer', '']
		]),
		'Follow-ups'
	);
	return {
		name: `${run}-leads.xlsx`,
		mimeType: XLSX_MIME,
		buffer: write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer
	};
}

test.beforeAll(async ({ browser, baseURL }) => {
	await asOwnPersonInCompany(browser, baseURL!, (page) => addCompanyAdmin(page, admin));
	own = await signInAsMember(browser, baseURL!, admin);
});

test.afterAll(async ({ browser, baseURL }) => {
	await own?.close().catch(() => undefined);
	// only the run's Administrator is switched off; no lead is deleted
	await asOwnPersonInCompany(browser, baseURL!, (page) =>
		cleanup(`member ${admin.email}`, () => switchOffIfActive(page, admin.email))
	);
});

const run = liveName('leads-import');

test('two leads and their three follow-ups land, leads first', async () => {
	test.setTimeout(120_000);
	const page = await adminPage();
	const d = watchPage(page);
	await page.goto('/leads/import');
	await hydrated(page);
	const commits = await importWorkbook(page, leadsWorkbook(run));
	const leads = commits.get('leads');
	const followUps = commits.get('lead_follow_ups');
	expect(leads, 'the leads sheet landed').toBeDefined();
	expect(followUps, 'the follow-ups sheet landed').toBeDefined();
	// a lead with a phone and a stage lands whole or with gaps (incomplete), never to fix
	const landed = tally(leads!);
	expect(landed.to_fix).toBe(0);
	expect(landed.created + landed.incomplete).toBe(2);
	expect(tally(followUps!).created).toBe(3);
	expectClean(d);
});

test('the same workbook again is already there, row for row', async () => {
	test.setTimeout(120_000);
	const page = await adminPage();
	const d = watchPage(page);
	await page.goto('/leads/import');
	await hydrated(page);
	const commits = await importWorkbook(page, leadsWorkbook(run));
	expect(tally(commits.get('leads')!).already_there).toBe(2);
	expect(tally(commits.get('lead_follow_ups')!).already_there).toBe(3);
	expectClean(d);
});
