import { expect, test, type Page } from './helpers/test';
import { listMockCalls, registerMocks, type MockFixture } from './helpers/mock';
import { signInAsTier } from './helpers/sign-in';
import { answer, workbook } from './helpers/book-fixtures';
import { fakePage } from '../support/fake/playwright.ts';

/**
 * The leads workbook import (W3 lists 4, Task 8): Team, Leads and Follow-ups of one file, the Lists sheet ignored; the
 * leads land first, then the follow-ups that name them; an owner by name is the Team sheet's mobile or email; a row Go
 * holds is read in the Leads Import inbox. The workbooks are built here; the mock stands for Go.
 */

const PERMISSIONS = ['crm.leads.read', 'crm.leads.import'];
const LEADS_PATH = '/api/v1/crm/leads/bulk';
const FOLLOW_UPS_PATH = '/api/v1/crm/follow-ups/bulk';

const TEAM = [
	['Name', 'Mobile', 'Email'],
	['Meera Sharma', '9876500001', 'meera.sharma@example.com']
];
const LEADS = [
	['Source key', 'Name', 'Stage', 'Next follow-up', 'Owner name'],
	['L1', 'Gupta Medical Hall', 'interested', '2027-01-15 11:30', 'Meera Sharma'],
	['L2', 'Rao Pharma Agency', 'lost', '', '']
];
const FOLLOW_UPS = [
	['Lead key', 'Date', 'Outcome', 'By'],
	['L1', '2026-12-10 11:00', 'connected', 'Meera Sharma'],
	['L1', '2026-12-10 16:30', 'callback requested', 'Meera Sharma'],
	['L2', '2026-12-05', 'not interested', '']
];
const FILE = () =>
	workbook({ Team: TEAM, Leads: LEADS, 'Follow-ups': FOLLOW_UPS, Lists: [['Stage'], ['new']] });

const EMPTY_LEADS: MockFixture[] = [
	{
		method: 'GET',
		path: '/api/v1/crm/leads',
		status: 200,
		body: fakePage(() => ({}), 0, { sort: 'created:desc' })
	}
];

type Body = { dry_run: boolean; rows: Array<Record<string, string>>; assume_keys?: object };
const calls = async () =>
	(await listMockCalls())
		.filter((c) => c.method === 'POST' && [LEADS_PATH, FOLLOW_UPS_PATH].includes(c.path))
		.map((c) => ({
			kind: c.path === LEADS_PATH ? 'leads' : 'follow-ups',
			body: JSON.parse(c.body) as Body
		}));

async function openImport(page: Page, extra: MockFixture[] = [], permissions = PERMISSIONS) {
	await signInAsTier(page, { tier: 'tenant-admin', permissions });
	await registerMocks(extra);
	await page.goto('/leads/import');
	await page.waitForSelector('html[data-hydrated="true"]');
}

test.describe('Leads: import the workbook', () => {
	test('leads land first, then the follow-ups that name them; the owner and the caller come from Team', async ({
		page
	}) => {
		await openImport(page, [answer(LEADS_PATH), answer(FOLLOW_UPS_PATH, undefined, 3)]);
		await expect(
			page.getByRole('heading', { level: 1, name: 'Import the leads workbook' })
		).toBeVisible();
		// the format is one click away: the template, the same link every import's upload step offers
		await expect(page.getByRole('link', { name: 'Download the template' })).toHaveAttribute(
			'href',
			'/import-templates/leads.xlsx'
		);
		await page.locator('input[type="file"]').setInputFiles(FILE());
		// the Lists sheet is not a sheet to import, and is no news
		await expect(page.getByRole('row', { name: /^Leads\b/ })).toContainText('Imports 2 rows');
		await expect(page.getByRole('row', { name: /^Follow-ups\b/ })).toContainText('Imports 3 rows');
		await expect(page.getByText(/Lists/)).toHaveCount(0);
		await page.getByRole('button', { name: 'Import', exact: true }).click();
		await expect(page.getByRole('button', { name: 'Download the result' })).toBeVisible();

		const sent = await calls();
		expect(sent.map((c) => `${c.kind}:${c.body.dry_run ? 'dry' : 'commit'}`)).toEqual([
			'leads:dry',
			'follow-ups:dry',
			'leads:commit',
			'follow-ups:commit'
		]);
		const commit = (kind: string) => sent.find((c) => c.kind === kind && !c.body.dry_run)!.body;
		// the owner by name is the member's mobile and email; the name itself is never sent
		expect(commit('leads').rows[0]).toMatchObject({
			source_key: 'L1',
			name: 'Gupta Medical Hall',
			stage: 'interested',
			next_follow_up: '2027-01-15 11:30',
			owner_mobile: '9876500001',
			owner_email: 'meera.sharma@example.com'
		});
		expect(commit('leads').rows[0]).not.toHaveProperty('owner_name');
		// a call's key is made: the lead, the day and its order among that day's calls
		expect(commit('follow-ups').rows.map((r) => r.source_key)).toEqual([
			'L1|2026-12-10 11:00|1',
			'L1|2026-12-10 16:30|1',
			'L2|2026-12-05|1'
		]);
		expect(commit('follow-ups').rows[0]).toMatchObject({
			lead_key: 'L1',
			by_mobile: '9876500001',
			by_name: 'Meera Sharma'
		});
		// a follow-up's dry run assumes the leads that passed theirs
		expect(sent[1]!.body.assume_keys).toEqual({ leads: ['L1', 'L2'] });
	});

	test('a row Go holds sends the person to the Leads Import inbox', async ({ page }) => {
		await openImport(page, [answer(LEADS_PATH, 1), answer(FOLLOW_UPS_PATH, undefined, 3)]);
		await page.locator('input[type="file"]').setInputFiles(FILE());
		await page.getByRole('button', { name: 'Import', exact: true }).click();
		await expect(page.getByRole('button', { name: 'Download the result' })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Open the Leads Import inbox' })).toHaveAttribute(
			'href',
			'/leads/import-inbox'
		);
	});

	test('the Leads app offers the import and the inbox to whoever may import', async ({ page }) => {
		await registerMocks(EMPTY_LEADS);
		await signInAsTier(page, { tier: 'tenant-admin', permissions: PERMISSIONS });
		await page.goto('/leads/all');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByRole('link', { name: 'Import leads' })).toHaveAttribute(
			'href',
			'/leads/import'
		);
		await expect(page.getByRole('link', { name: 'Import inbox' })).toHaveAttribute(
			'href',
			'/leads/import-inbox'
		);
	});

	test('without crm.leads.import there is no import and no inbox', async ({ page }) => {
		await registerMocks(EMPTY_LEADS);
		await signInAsTier(page, { tier: 'tenant-user', permissions: ['crm.leads.read'] });
		await page.goto('/leads/all');
		await page.waitForSelector('html[data-hydrated="true"]');
		await expect(page.getByRole('link', { name: 'Import leads' })).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'Import inbox' })).toHaveCount(0);
	});
});
